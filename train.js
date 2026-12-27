import {
  diagrams,
  protectionOffset,
  pass,
  end,
  schedule,
  serviceLimits,
  leadingRear,
} from "./service.js";
export { pass, end, lineEnd } from "./service.js";
const fullService = 7;
export const emergencyNotch = fullService + 1;
export const timetable = {
  departure: 9 * 3600 + 20 * 60,
  through: 9 * 3600 + 29 * 60,
  arrival: 9 * 3600 + 37 * 60 + 45,
};
export function clockText(seconds) {
  return [3600, 60, 1]
    .map((unit, i) =>
      String(Math.floor(seconds / unit) % (i ? 60 : 24)).padStart(2, "0"),
    )
    .join(":");
}
export const starts = [
  { s: 0, speed: 0, elapsed: 0 },
  { s: 14500, speed: 300, elapsed: 310 },
  {
    s: end - 5700,
    speed: 220,
    elapsed: 870,
    localTime: 1150,
    expressTime: 880,
    expressSpeed: 300,
  },
  { s: pass - 1500, speed: 310, elapsed: 522, localTime: 545 },
  {
    s: end - 800,
    speed: 72,
    elapsed: 985,
    localTime: 1280,
    expressTime: 1010,
    expressSpeed: 200,
  },
  { s: 64000, speed: 160, elapsed: 1060, localTime: 1490 },
  { s: 74400, speed: 220, elapsed: 1295, localTime: 1690 },
];
export const tunnels = [
  [6600, 8400],
  [21000, 24100],
  [39000, 41200],
  [47800, 49500],
  [68400, 71000],
];
export const limits = serviceLimits(schedule("short"));
export const tunnel = (s) => tunnels.some(([a, b]) => s >= a && s < b);
export function height(s) {
  if (s > 64000 && s < 76000)
    return 19 * (1 - Math.cos(((s - 64000) * Math.PI) / 6000));
  if (s < 2500 || s > 52500) return 0;
  if (s >= 27500 && s <= 32500) {
    // Flat platform and points with zero gradient at both transitions.
    if (s < 30500) return 20 + 16 * Math.cos((Math.PI * (s - 27500)) / 3000);
    if (s <= 31700) return 4;
    return 2 + 2 * Math.cos((Math.PI * (s - 31700)) / 800);
  }
  return 18 * (1 - Math.cos(((s - 2500) * Math.PI) / 5000));
}
export const grade = (s) => 500 * (height(s + 1) - height(s - 1));
// Game-specific onboard curves. Store squared speed at 10 m intervals so
// interpolation preserves constant acceleration within each interval.
const curves = new Map();
const spacing = 10;
function trainSlope(s) {
  return (9.81 * (height(s) - height(s - 250))) / 250;
}
function brakingTable(point, target) {
  const key = point * 100 + target;
  if (curves.has(key)) return curves.get(key);
  const squared = [(target / 3.6) ** 2];
  while (squared.at(-1) < (320 / 3.6) ** 2) {
    const s = point - (squared.length - 0.5) * spacing;
    const rate = (target === 75 ? 0.43 : 0.36) + trainSlope(s);
    squared.push(squared.at(-1) + 2 * rate * spacing);
  }
  curves.set(key, squared);
  return squared;
}
function superviseTarget(result, s, point, target) {
  const offset = Math.max(0, point - s) / spacing;
  if (offset > 2000) return;
  const table = brakingTable(point, target);
  const i = Math.floor(offset);
  if (i + 1 >= table.length) return;
  const delta = table[i + 1] - table[i];
  const cap = Math.sqrt(table[i] + delta * (offset - i)) * 3.6;
  if (cap < result.cap)
    Object.assign(result, { cap, target, point, rate: delta / (2 * spacing) });
}
export function pattern(s, profile = limits) {
  let cap = profile[0][1],
    target = 0,
    point = profile.at(-1)[0];
  for (const [x, v] of profile) {
    if (x <= s) {
      cap = v;
      continue;
    }
    target = v;
    point = x;
    break;
  }
  const result = { cap, target, point, rate: 0 };
  // The next 75 km/h entry point gates the station stop pattern.
  for (const [x, v] of profile) {
    if (x <= s || (v !== 75 && v !== 0)) continue;
    superviseTarget(result, s, x, v);
    break;
  }
  return result;
}
export class Train {
  constructor(mode = 0, service = "short", diagram = "standard") {
    const start = starts[mode];
    const { s, speed, elapsed } = start;
    this.service = service;
    this.diagram = diagrams[diagram];
    this.weather = this.diagram.weather;
    this.calls = schedule(service, diagram);
    this.callIndex = this.calls.findIndex((call) => call.s >= s);
    if (this.callIndex < 0) throw new RangeError("開始位置が運転区間外です");
    this.profile = serviceLimits(this.calls, this.callIndex);
    this.doorsOpen = false;
    this.ready = false;
    this.s = s;
    this.v =
      (service === "express" ? (start.expressSpeed ?? speed) : speed) / 3.6;
    this.time =
      service === "local"
        ? (start.localTime ?? elapsed)
        : service === "express"
          ? (start.expressTime ?? elapsed)
          : elapsed;
    if (mode && diagram !== "standard") {
      // Leave enough time from each practice start to the next timing point.
      const remaining = {
        express: [0, 195, diagram === "morning" ? 85 : 120, 20, 18, 385, 210],
        short: [0, 195, 210, 20, 85],
        local: [0, 350, 210, 120, 85, 390, 210],
      }[service][mode];
      if (remaining !== undefined) this.time = this.call.due - remaining;
    }
    if (mode)
      this.v = Math.min(this.v, Math.max(0, this.supervision(s).cap - 2) / 3.6);
    this.resetUntil = 0;
    this.cruise = 0;
    this.effort = 0;
    this.regen = 0;
    this.passedAt = null;
    this.arrivedAt = null;
    this.p = 0;
    this.b = mode ? 0 : 4;
    this.a = 0;
    this.auto = false;
    this.atcEmergency = false;
    this.block = false;
    this.bc = (this.b / fullService) * 0.4;
    this.mr = 0.86;
    this.compressor = false;
  }
  get eb() {
    return this.atcEmergency || this.b === emergencyNotch;
  }
  get call() {
    return this.calls[this.callIndex];
  }
  get destination() {
    return this.calls.at(-1).s;
  }
  stopsAt(center) {
    return (
      center < 0 ||
      this.calls.some((call) => call.stop && call.s === center + 125)
    );
  }
  supervision(s) {
    const result = pattern(s, this.profile);
    if (this.service === "express") {
      const boundary = Math.floor(this.leadingRear / 1000) * 1000 - 200;
      // A restrictive block has one stop curve, without a station handover.
      superviseTarget(result, s, boundary, 0);
    }
    return result;
  }
  get leadingRear() {
    return leadingRear(this.time + this.diagram.lead);
  }
  get originTime() {
    if (this.diagram.origin !== undefined) return this.diagram.origin;
    return timetable.departure + (this.weather === "night" ? 43200 : 0);
  }
  get now() {
    return this.originTime + this.time;
  }
  updateAir(dt, brake, service, fraction = this.airFraction) {
    // Simplified blended braking. Pneumatic effort increases as regeneration fades.

    const target = this.eb ? 0.5 : ((0.4 * brake) / service) * fraction;
    const change =
      (target - this.bc) *
      (1 - Math.exp(-dt / (this.eb ? 0.28 : target > this.bc ? 0.62 : 0.91)));
    this.bc += change;
    if (this.mr < 0.76) this.compressor = true;
    if (this.mr >= 0.88) this.compressor = false;
    this.mr = Math.min(
      0.88,
      Math.max(
        0.6,
        this.mr -
          0.16 * Math.max(0, change) +
          (this.compressor ? 0.013 : -0.0001) * dt,
      ),
    );
  }
  get airFraction() {
    return this.eb ? 1 : 1 - 0.66 * Math.min(1, this.speed / 35);
  }
  get speed() {
    return this.v * 3.6;
  }
  get warning() {
    return (
      !this.auto &&
      !this.eb &&
      this.v > 1 &&
      this.speed > this.supervision(this.s + this.v * 6).cap
    );
  }
  get overrun() {
    return (
      this.call.stop && this.call.actual === null && this.s > this.call.s + 2
    );
  }
  get manualApproach() {
    const remaining = this.call.s - this.s;
    return (
      this.call.stop &&
      remaining > 0 &&
      remaining <= 1000 &&
      this.speed > 0 &&
      this.speed <= 75 &&
      !this.auto &&
      !this.eb
    );
  }
  get overtaking() {
    const { passTime, s } = this.call;
    if (passTime === undefined) return null;
    const v = 275 / 3.6;
    const front = s + (this.time - passTime) * v;
    return { front, v, delta: this.s - front };
  }
  get status() {
    if (this.doorsOpen && this.overtaking?.delta > -250) return "戸開・通過待ち";
    if (this.eb) return "非常制動";
    if (this.overrun) return "停止位置超過";
    return this.arrivedAt !== null
      ? "終着・戸開"
      : this.doorsOpen
        ? "戸開・停車中"
        : this.ready
          ? "戸閉・出発可"
          : this.auto
            ? "ATC制動"
            : this.block
              ? "力行切・再投入"
              : this.s >= this.destination - 2 && !this.v
                ? "停車"
                : this.cruise
                  ? "定速 " + this.cruise
                  : this.b
                    ? "常用制動"
                    : this.p
                      ? "力行"
                      : this.v
                        ? "惰行"
                        : "出発可";
  }
  control(k) {
    if (k === "cruise") {
      if (this.cruise) this.cruise = 0;
      else if (
        !this.b &&
        !this.auto &&
        !this.eb &&
        !this.block &&
        this.speed >= 30 &&
        this.supervision(this.s).cap >= 32
      ) {
        this.cruise = Math.min(
          Math.round(this.speed),
          Math.floor(this.supervision(this.s).cap) - 2,
        );
        this.p = 0;
      }
      return;
    }
    if (["reset", "cut", "up", "down", "apply"].includes(k)) this.cruise = 0;
    if (k === "reset") {
      this.resetUntil = this.time + 0.22;
      if (!this.v && !this.p && this.b >= 1) {
        this.atcEmergency = false;
        if (this.b === emergencyNotch) this.b = fullService;
      }
    }
    if (k === "cut") this.p = 0;
    if (
      k === "up" &&
      this.supervision(this.s).cap > 0 &&
      !this.b &&
      !this.eb &&
      !this.overrun &&
      this.s < this.destination &&
      !this.doorsOpen &&
      this.arrivedAt === null
    )
      this.p = Math.min(13, this.p + 1);
    if (k === "down") this.p = Math.max(0, this.p - 1);
    if (k === "apply") {
      this.p = 0;
      this.b = Math.min(emergencyNotch, this.b + 1);
    }
    if (k === "release") this.b = Math.max(0, this.b - 1);
    if (!this.p) this.block = false;
  }
  step(dt) {
    const call = this.call;
    if (this.doorsOpen) {
      if (
        call.depart !== null &&
        this.time >= Math.max(call.depart, call.actual + 25)
      ) {
        this.doorsOpen = false;
        this.ready = true;
        this.profile = serviceLimits(this.calls, this.callIndex + 1);
      } else {
        this.time += dt;
        this.updateAir(dt, Math.max(this.b / fullService, 0.35), 1);
        return;
      }
    }
    const { cap, rate } = this.supervision(this.s);
    const error = this.speed - cap;
    if (
      error > 8 ||
      (call.stop &&
        call.actual === null &&
        this.s > call.s + protectionOffset + 2 &&
        this.v > 0)
    )
      this.atcEmergency = true;
    if (error > 0 || (cap === 0 && this.v > 0)) this.auto = true;
    if (error < -2 || !this.v) this.auto = false;
    if ((this.auto || this.eb) && this.p) this.block = true;
    const length = 250;
    let covered = 0;
    for (const [a, b] of tunnels)
      covered += Math.max(
        0,
        Math.min(this.s, b) - Math.max(this.s - length, a),
      );
    const drag =
      0.009 + 0.000015 * this.v * this.v * (1 + (0.32 * covered) / length);
    const slope = trainSlope(this.s);
    // Optional simulator aid. Drop out before the falling ATC envelope.
    if (
      this.eb ||
      this.auto ||
      this.block ||
      this.b ||
      (this.cruise && this.cruise > this.supervision(this.s + this.v * 6).cap)
    )
      this.cruise = 0;
    const available = Math.min(0.484, 9600 / 453.5 / Math.max(1, this.v));
    const request = this.cruise
      ? drag + slope + (this.cruise / 3.6 - this.v) * 0.38
      : 0;
    this.effort =
      this.eb || this.auto || this.block || this.b || cap === 0
        ? 0
        : this.cruise
          ? Math.min(1, Math.max(0, request / available))
          : this.p / 13;
    const traction = this.effort * available;
    const service = 0.78 - 0.16 * Math.min(1, this.speed / 320);
    // Follow the falling envelope, compensating for rolling resistance and grade.
    const required =
      rate && cap > 2
        ? (rate * this.speed) / cap + 0.17 * (error + 0.45) - drag - slope
        : 0.45;
    const correction = this.auto ? Math.min(service, Math.max(0, required)) : 0;
    const brake = this.eb
      ? 1
      : Math.max(
          (this.b / fullService) * service,
          correction,
          Math.min(0.21, -request),
        );
    const fraction = this.airFraction;
    this.updateAir(dt, brake, service, fraction);
    const electric = brake * (1 - fraction);
    this.regen = this.eb ? 0 : electric / service;
    const pneumatic = this.eb ? this.bc / 0.5 : (this.bc * service) / 0.4;
    const demand = traction - electric - pneumatic - drag - slope;
    const jerk = (this.eb ? 2 : this.auto ? 0.98 : 0.48) * dt;
    this.a += Math.max(-jerk, Math.min(jerk, demand - this.a));
    const next = Math.max(0, this.v + this.a * dt);
    const previous = this.s;
    this.s += ((this.v + next) * dt) / 2;
    this.v = next;
    if (!next) this.a = 0;
    this.time += dt;
    if (this.ready && this.v > 0) {
      call.left = this.time;
      this.ready = false;
      this.callIndex++;
    } else if (!call.stop && previous < call.s && this.s >= call.s) {
      call.actual = this.time;
      if (!this.callIndex) this.passedAt = this.now;
      this.callIndex++;
    } else if (
      call.stop &&
      call.actual === null &&
      Math.abs(this.s - call.s) <= 2 &&
      !this.v
    ) {
      call.actual = this.time;
      this.doorsOpen = true;
      if (call.depart !== null && Math.random() < 0.4)
        call.passTime = this.time + 8 + Math.random() * 4;
      this.p = 0;
      this.cruise = 0;
      if (call.depart === null) this.arrivedAt = this.now;
    }
  }
}
