import { layout, separation, lead, turnoutLength } from "./stations.js";
import { cant } from "./land.js";
export const stagger = (s) =>
  0.025 * (1 - 2 * Math.abs(((((s - 2.5) % 100) + 100) % 100) / 50 - 1));
const gaugeCenter = 0.752;
// A positive lateral coordinate always points toward the platform.
// Short segments let the blades and the swing nose meet the selected running rail.
export function trackwork(s, put, train) {
  const { u, station, offset } = layout(s, train);
  const sign = station && s > station.center ? -1 : 1;
  const bank = cant(s);
  const track = (x, y, z, w, h, d, c, material = "plain", slope = 0) => {
    put(
      x,
      y + (y < 1 ? Math.sin(bank) * (x - (x < 2.15 ? 0 : 4.3)) : 0),
      z,
      w,
      h,
      d * Math.hypot(1, slope) + 0.012,
      c,
      material,
      y < 1 ? bank : 0,
      -Math.atan(slope),
    );
  };
  function rail(x, z, len, slope, width = 1) {
    track(x, 0.104, z, 0.145 * width, 0.13, len, 0x604235, "plain", slope);
    track(x, 0.176, z, 0.078 * width, 0.043, len, 0xc0c2bb, "steel", slope);
  }
  function wire(x, slope) {
    const sag = (d) => Math.sin(((d - 2.5) * Math.PI) / 50) ** 2 * 0.025;
    const drop = (sag(s + 2.5) + sag(s - 2.5)) / 2;
    track(
      x + stagger(s),
      5,
      s,
      0.026,
      0.026,
      5,
      0x2c3031,
      "plain",
      slope + (stagger(s + 2.5) - stagger(s - 2.5)) / 5,
    );
    put(
      x,
      6.18 - drop,
      s,
      0.029,
      0.029,
      5.04 * Math.hypot(1, slope),
      0x373938,
      "plain",
      0,
      -Math.atan(slope),
      undefined,
      false,
      Math.atan((sag(s - 2.5) - sag(s + 2.5)) / 5),
    );
    put(
      x + stagger(s) / 2,
      5.59 - drop * 0.5,
      s,
      0.014,
      1.2 - drop,
      0.014,
      0x464b4c,
      "plain",
      Math.atan(stagger(s) / (1.2 - drop)),
    );
  }
  for (const side of [-1, 1]) {
    const center = side < 0 ? 0 : 4.3;
    const x = (d) => center + side * d;
    wire(center, 0);
    if (u > 0) {
      const a = x(separation(u - sign * 2.5));
      const b = x(separation(u + sign * 2.5));
      wire((a + b) / 2, (b - a) / 5);
    }
    if (u < 0 || u >= lead) {
      for (let d of offset ? [0, offset] : [0]) {
        track(x(d), -0.024, s, 2.48, 0.152, 5.025, 0xffffff, "slab");
        for (let k of [-1, 1]) rail(x(d + k * gaugeCenter), s, 5.04, 0);
      }
      continue;
    }
    // Common long bearers carry both tracks across the switch and crossing.
    if (u < turnoutLength + 4) {
      track(
        x(offset * 0.5),
        -0.055,
        s,
        2.66 + offset + 0.17,
        0.106,
        5.01,
        0x77756f,
        "concrete",
      );
      for (let n = 0; n < 8; n++) {
        const z = s - 2.5 + (n + 0.5) * 0.625,
          d = separation(u + sign * (z - s));
        put(x(d / 2), 0.015, z, 2.5 + d, 0.075, 0.26, 0xa7a296);
        for (const k of [-1, 1]) {
          put(x(k * gaugeCenter), 0.058, z, 0.32, 0.04, 0.19, 0x433f36);
          if (d > 0.35)
            put(x(d + k * gaugeCenter), 0.058, z, 0.32, 0.04, 0.19, 0x433f36);
        }
      }
    } else {
      track(center, -0.024, s, 2.48, 0.152, 5.025, 0xffffff, "slab");
      track(
        x(offset),
        -0.024,
        s,
        2.48,
        0.152,
        5.025,
        0xffffff,
        "slab",
        (side * sign * (separation(u + 2.5) - separation(u - 2.5))) / 5,
      );
    }
    const diverging =
      (train ? train.stopsAt(station.center) : station.stop) && side === -1;
    for (let n = 0; n < 5; n++) {
      const z = s + n - 2,
        at = u + sign * (z - s);
      const d = separation(at),
        slope = side * sign * (separation(at + 0.5) - separation(at - 0.5));
      const gap = 0.125 * Math.max(0, 1 - at / 20);
      const blade = Math.min(1, at / 16);
      const frog = Math.abs(d - 2 * gaugeCenter) < 0.102;
      rail(x(-gaugeCenter), z, 1, 0);
      rail(x(d + gaugeCenter), z, 1, slope);
      if (at > 1.5) {
        if (!frog || !diverging)
          rail(x(gaugeCenter - (diverging ? gap : 0)), z, 1, 0, blade);
        if (!frog || diverging)
          rail(x(d - gaugeCenter + (diverging ? 0 : gap)), z, 1, slope, blade);
      }
      if (Math.abs(d - 2 * gaugeCenter) < 0.31) {
        const nose = diverging ? d - gaugeCenter : gaugeCenter;
        for (let k of [-1, 1])
          track(
            x(nose + k * (0.115 + Math.abs(d - 2 * gaugeCenter) * 0.33)),
            0.136,
            z,
            0.062,
            0.092,
            1,
            0x6d6255,
            "steel",
            diverging ? slope : 0,
          );
      }
    }
    // Covered cable trough along the outside of the turnout and branches to each drive.
    track(x(offset + 1.87), 0.055, s, 0.29, 0.18, 4.96, 0xb0ada3, "concrete");
    if ([2.5, 12.5, 52.5].includes(u)) {
      put(center, 0.015, s - 0.39, 3.9, 0.047, 0.09, 0x333638);
      put(x(-1.52), 0.137, s, 0.53, 0.31, 1.04, 0x4a5257);
      put(x(-1.52), 0.313, s, 0.57, 0.053, 1.07, 0x989c98);
      for (const dz of [-0.18, 0.18])
        put(x(-0.29), 0.082, s + dz, 2.41, 0.052, 0.046, 0x292b2d);
    }
  }
}
