export const pass = 31100,
  end = pass + 30900;
export const timetable = {
  departure: 9 * 3600 + 20 * 60,
  through: 9 * 3600 + 29 * 60,
  arrival: 9 * 3600 + 38 * 60,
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
  { s: end - 5700, speed: 220, elapsed: 870 },
  { s: pass - 1500, speed: 310, elapsed: 522 },
  { s: end - 800, speed: 72, elapsed: 1000 },
];
export const tunnels = [
  [6600, 8400],
  [21000, 24100],
  [39000, 41200],
  [47800, 49500],
];
export const limits = [
  [0, 80],
  [700, 160],
  [2400, 275],
  [5100, 320],
  [end - 3500, 160],
  [end - 1000, 75],
  [end - 300, 30],
  [end, 0],
];
export const tunnel = (s) => tunnels.some(([a, b]) => s >= a && s < b);
export function height(s) {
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
export function pattern(s) {
  let cap = limits[0][1],
    target = 0,
    point = end,
    rate = 0,
    upcoming = false;
  for (const [x, v] of limits) {
    if (x <= s) {
      cap = v;
      continue;
    }
    if (!upcoming) {
      target = v;
      point = x;
      upcoming = true;
    }
    // The vehicle estimates a speed envelope from each lower limit.
    const a = v === 0 ? 0.36 : 0.43;
    const curve = Math.sqrt((v / 3.6) ** 2 + 2 * a * (x - s)) * 3.6;
    if (curve < cap) {
      cap = curve;
      target = v;
      point = x;
      rate = a;
    }
  }
  return { cap, target, point, rate };
}
export class Train {
  constructor(mode = 0) {
    const { s, speed, elapsed } = starts[mode];
    this.s = s;
    this.v = speed / 3.6;
    this.time = elapsed;
    this.resetUntil = 0;
    this.cruise = 0;
    this.effort = 0;
    this.passedAt = null;
    this.arrivedAt = null;
    this.p = 0;
    this.b = mode ? 0 : 4;
    this.a = 0;
    this.auto = false;
    this.eb = false;
    this.block = false;
    this.bc = (this.b / 7) * 0.4;
    this.mr = 0.86;
    this.compressor = false;
  }
  get now() {
    return timetable.departure + this.time;
  }
  updateAir(dt, brake, service) {
    // Simplified blended braking. Pneumatic effort increases as regeneration fades.
    const blend = 1 - 0.66 * Math.min(1, this.speed / 35);
    const target = this.eb ? 0.5 : ((0.4 * brake) / service) * blend;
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
  get speed() {
    return this.v * 3.6;
  }
  get warning() {
    return (
      !this.auto &&
      !this.eb &&
      this.v > 1 &&
      this.speed > pattern(this.s + this.v * 6).cap
    );
  }
  get status() {
    return this.eb
      ? "非常制動"
      : this.auto
        ? "ATC制動"
        : this.block
          ? "力行切・再投入"
          : this.s >= end - 2 && !this.v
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
        pattern(this.s).cap >= 32
      ) {
        this.cruise = Math.min(
          Math.round(this.speed),
          Math.floor(pattern(this.s).cap) - 2,
        );
        this.p = 0;
      }
      return;
    }
    if (["cut", "up", "down", "apply", "eb"].includes(k)) this.cruise = 0;
    if (k === "reset") this.resetUntil = this.time + 0.22;
    if (k === "reset" && !this.v && !this.p && this.b >= 1) this.eb = false;
    if (k === "eb") {
      this.eb = true;
      this.b = 7;
      this.p = 0;
    }
    if (k === "cut") this.p = 0;
    if (k === "up" && !this.b && !this.eb && this.s < end)
      this.p = Math.min(13, this.p + 1);
    if (k === "down") this.p = Math.max(0, this.p - 1);
    if (k === "apply") {
      this.p = 0;
      this.b = Math.min(7, this.b + 1);
    }
    if (k === "release" && !this.eb) this.b = Math.max(0, this.b - 1);
    if (!this.p) this.block = false;
  }
  step(dt) {
    const { cap, rate } = pattern(this.s);
    const error = this.speed - cap;
    if (error > 8 || (this.s > end + 2 && this.v > 0)) this.eb = true;
    if (error > 0 || (cap === 0 && this.v > 0)) this.auto = true;
    if (error < -2 || !this.v) this.auto = false;
    if ((this.auto || this.eb) && this.p) this.block = true;
    const drag =
      0.009 + 0.000015 * this.v * this.v * (tunnel(this.s) ? 1.32 : 1);
    const slope = grade(this.s) * 0.00981;
    // Optional simulator aid. Drop out before the falling ATC envelope.
    if (
      this.eb ||
      this.auto ||
      this.block ||
      this.b ||
      (this.cruise && this.cruise > pattern(this.s + this.v * 6).cap)
    )
      this.cruise = 0;
    const available = Math.min(0.484, 9600 / 453.5 / Math.max(1, this.v));
    const request = this.cruise
      ? drag + slope + (this.cruise / 3.6 - this.v) * 0.38
      : 0;
    this.effort =
      this.eb || this.auto || this.block || this.b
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
      : Math.max((this.b / 7) * service, correction, Math.min(0.21, -request));
    this.updateAir(dt, brake, service);
    const demand = traction - brake - drag - slope;
    const jerk = (this.eb ? 2 : this.auto ? 0.98 : 0.48) * dt;
    this.a += Math.max(-jerk, Math.min(jerk, demand - this.a));
    const next = Math.max(0, this.v + this.a * dt);
    const previous = this.s;
    this.s += ((this.v + next) * dt) / 2;
    this.v = next;
    if (!next) this.a = 0;
    this.time += dt;
    if (this.s >= pass && previous < pass && this.passedAt === null)
      this.passedAt = this.now;
    if (Math.abs(this.s - end) <= 2 && !this.v && this.arrivedAt === null)
      this.arrivedAt = this.now;
  }
}
