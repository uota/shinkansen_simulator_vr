import { pattern, tunnel } from "./train.js";
import { layout } from "./stations.js";
import { approaching, crossing } from "./route.js";
let ctx, engine;
export function activate() {
  if (!ctx) {
    ctx = new AudioContext();
    engine = createEngine(ctx);
  }
  if (ctx.state === "suspended") return ctx.resume();
}
export function sound(train, paused) {
  if (ctx) engine(train, paused, ctx.currentTime);
}
// All layers share a clock and a softly limited mix. A separate factory lets
// the same synthesis graph run in an OfflineAudioContext for regression tests.
export function createEngine(audio) {
  const bus = audio.createGain(),
    limiter = audio.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.knee.value = 10;
  limiter.ratio.value = 5;
  bus.gain.value = 0.76;
  bus.connect(limiter).connect(audio.destination);
  const samples = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
  const data = samples.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const right = audio.createStereoPanner();
  right.pan.value = 0.76;
  right.connect(bus);
  function layer(type, q = 1, out = bus) {
    const gain = audio.createGain();
    gain.gain.value = 0;
    gain.connect(out);
    let src, freq;
    if (type === "sine" || type === "triangle") {
      src = audio.createOscillator();
      src.type = type;
      freq = src.frequency;
      src.connect(gain);
    } else {
      src = audio.createBufferSource();
      src.buffer = samples;
      src.loop = true;
      const f = audio.createBiquadFilter();
      f.type = type;
      f.Q.value = q;
      src.connect(f).connect(gain);
      freq = f.frequency;
    }
    src.start();
    return (time, hz, volume, tau = 0.085) => {
      freq.setTargetAtTime(hz, time, 0.045);
      gain.gain.setTargetAtTime(volume, time, tau);
    };
  }
  const rumble = layer("bandpass", 3.4),
    bogies = layer("bandpass", 4.6);
  const cabin = layer("bandpass", 4),
    hum = layer("sine"),
    harmonic = layer("sine"),
    span = layer("bandpass", 5),
    passing = layer("bandpass", 1.3, right),
    impulse = layer("lowpass", 0.8, right),
    rain = layer("bandpass", 0.65);
  let notch;
  // Soften the top end of steady wind without muffling alerts or passing trains.
  const windFilter = audio.createBiquadFilter();
  windFilter.type = "highshelf";
  windFilter.frequency.value = 4700;
  windFilter.gain.value = -3;
  windFilter.connect(bus);
  const body = layer("lowpass", 0.77),
    rail = layer("bandpass", 1.4),
    air = layer("highpass", 0.67, windFilter),
    resonance = layer("bandpass", 3.8);
  const rotors = [layer("sine"), layer("sine"), layer("sine"), layer("sine")];
  const gear = layer("bandpass", 12),
    carrier = layer("bandpass", 6),
    fan = layer("bandpass", 1.55);
  const brake = layer("bandpass", 1.25),
    release = layer("highpass", 0.75);
  let ringReady = 0;
  let previousTrain, previousCap;
  let last = "",
    prevBC = 0,
    prevJoint = "",
    lastTime = -1;
  function joint(time) {
    for (let j = 0; j < 2; j++) {
      const strike = audio.createBufferSource(),
        low = audio.createBiquadFilter(),
        g = audio.createGain();
      strike.buffer = samples;
      low.frequency.value = 370;
      strike.connect(low).connect(g).connect(bus);
      const onset = time + j * 0.055;
      g.gain.setValueAtTime(0.42, onset);
      g.gain.exponentialRampToValueAtTime(0.001, onset + 0.15);
      strike.start(onset, 1, 0.16);
    }
  }
  return (t, paused, time) => {
    bus.gain.setTargetAtTime(paused ? 0 : 0.76, time, 0.018);
    if (paused) return;
    const speed = t.speed,
      ratio = Math.min(1, speed / 320),
      rolling = Math.sqrt(ratio);
    const wheel = t.v / (Math.PI * 0.86);
    const regen = t.eb
      ? 0
      : Math.min(1, Math.max(0, -t.a) * 1.45) * Math.min(1, speed / 25);
    const power =
      t.block || t.eb || t.auto || t.b ? 0 : t.cruise ? t.effort : t.p / 13;
    const setting = t.b * 16 + t.p;
    if (notch !== undefined && notch !== setting) {
      const click = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        env = audio.createGain();
      click.buffer = samples;
      filter.type = "bandpass";
      filter.frequency.value = t.b ? 640 : 880;
      filter.Q.value = 1.3;
      click.connect(filter).connect(env).connect(bus);
      env.gain.setValueAtTime(0.28, time);
      env.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
      click.start(time, 0, 0.065);
    }
    notch = setting;
    const load = Math.sqrt(Math.max(power, regen * 0.72));
    // Model electrical harmonics and narrow bands around gear mesh frequency.
    const electric = ((wheel * 82) / 31) * 2 + power * 2.7 - regen * 1.7;
    const traction = load * (1 - 0.61 * ratio);
    rotors.forEach((tone, i) => {
      const hz = Math.max(18, electric * [2, 4, 6, 6.027][i]);
      tone(
        time,
        hz,
        traction *
          [0.019, 0.008, 0.005, 0.003][i] *
          Math.min(1, (hz - 18) / 65),
      );
    });
    gear(time, Math.max(60, 82 * wheel), (0.032 + 0.087 * load) * rolling);
    carrier(
      time,
      465 + Math.min(1, speed / 72) * 295,
      0.037 * traction * Math.exp(-speed / 91),
    );
    fan(time, 132, 0.037 + (t.compressor ? 0.043 : 0));
    const bore = tunnel(t.s);
    // A faint stationary pair and a broad rolling band, estimated from the cab recording.
    hum(time, 100, 0.005 + 0.008 * rolling);
    harmonic(time, 200, 0.002 + 0.003 * rolling);
    cabin(
      time,
      78 - 13 * Number(bore),
      (0.39 + (bore ? 0.68 : 0)) * rolling,
      0.24,
    );
    const modulation =
      1 + 0.07 * Math.sin(t.s * 0.46) + 0.035 * Math.sin(t.s * 1.13);
    rumble(
      time,
      46 + ratio * 12,
      (bore ? 1.06 : 0.39) * rolling * modulation,
      0.17,
    );
    bogies(time, 122 + ratio * 36, 0.21 * rolling * modulation);
    body(time, 87 + 55 * ratio, 0.49 * rolling);
    span(
      time,
      110,
      crossing(t.s)
        ? rolling * (0.56 + 0.1 * Math.cos((t.s * Math.PI) / 12.5))
        : 0,
      0.16,
    );
    rain(
      time,
      1550,
      t.weather === "rain" && !bore ? 0.045 + 0.04 * ratio : 0,
      0.29,
    );
    const other = approaching(t);
    const d = other?.delta ?? 1200;
    const strength = other ? (other.v + t.v) / 165 : 0;
    const distance = Math.max(d, -250 - d, 0);
    passing(
      time,
      d > 0 ? 630 : 396,
      (strength * 0.45) / (1 + (distance / 45) ** 2),
      0.055,
    );
    impulse(
      time,
      109,
      strength *
        (1.55 * Math.exp(-(d * d) / 450) +
          0.84 * Math.exp(-((d + 250) ** 2) / 480)),
      0.04,
    );
    rail(time, 181 + 330 * ratio, 0.092 * rolling);
    air(time, 2380 - 1350 * ratio, 0.012 * ratio ** 1.55);
    resonance(time, 123 + 51 * ratio, (bore ? 0.48 : 0.04) * rolling, 0.32);
    brake(time, 950 + speed * 3, t.bc * 0.093 * rolling);
    const rate = (prevBC - t.bc) / Math.max(0.01, time - lastTime);
    release(time, 1630, Math.min(0.028, Math.max(0, rate * 0.074)), 0.12);
    lastTime = time;
    prevBC = t.bc;
    const { station, u } = layout(t.s);
    if (station && t.v > 3 && (Math.abs(u - 54) < 4 || Math.abs(u - 4) < 4)) {
      const id =
        station.center +
        ":" +
        Math.sign(t.s - station.center) +
        ":" +
        Math.round(u / 50);
      if (id !== prevJoint) joint(time);
      prevJoint = id;
    }
    const cap = Math.floor(pattern(t.s).cap);
    const raised = previousTrain === t && cap > previousCap;
    if (previousTrain !== t) {
      last = "";
      ringReady = 0;
    }
    previousTrain = t;
    previousCap = cap;
    const state = t.eb ? "eb" : t.auto ? "auto" : t.warning ? "warn" : "";
    // Two resonances repeatedly heard in the museum recording. Avoid
    // restarting the notification for short warning/brake transitions.
    if (
      (raised && !t.eb) ||
      (state && last !== state && (state === "eb" || time >= ringReady))
    ) {
      const emergency = state === "eb";
      ringReady = time + 2.4;
      const strike = (hz, delay, level, decay) => {
        const osc = audio.createOscillator(),
          g = audio.createGain(),
          start = time + delay;
        osc.frequency.setValueAtTime(hz * 1.002, start);
        osc.frequency.exponentialRampToValueAtTime(hz, start + 0.027);
        osc.connect(g).connect(bus);
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(level, start + 0.006);
        g.gain.exponentialRampToValueAtTime(level * 0.39, start + decay * 0.54);
        g.gain.exponentialRampToValueAtTime(0.00001, start + decay);
        osc.start(start);
        osc.stop(start + decay + 0.01);
      };
      if (emergency) {
        for (const delay of [0, 0.22, 0.44]) strike(960, delay, 0.058, 0.34);
      } else {
        const level = state === "warn" ? 0.021 : 0.029;
        strike(3432, 0, level * 0.51, 0.67);
        strike(1716, 0, level * 0.15, 0.39);
        strike(2604, 0.61, level, 0.88);
        strike(1302, 0.61, level * 0.22, 0.42);
      }
    }
    last = state;
  };
}
