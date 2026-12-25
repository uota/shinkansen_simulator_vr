import { MathUtils } from "three";
import { tunnels } from "./train.js";

// The sky, sun, reflected light through the windows and distant haze all
// use the same outdoor exposure. Snow reflects more diffuse light from below.
const profiles = {
  day: {
    sun: 0xfff4e6,
    direct: 2.08,
    sky: 0xd5e2e6,
    diffuse: 1.12,
    haze: 0xbac9cd,
    density: 0.00194,
    beam: 35,
    portal: 0.93,
    window: 1,
  },
  dusk: {
    sun: 0xfbc093,
    direct: 1.52,
    sky: 0xb4c1cf,
    diffuse: 0.89,
    haze: 0xb69787,
    density: 0.00194,
    beam: 340,
    portal: 0.28,
    window: 0.35,
  },
  night: {
    sun: 0xa5bdea,
    direct: 0.055,
    sky: 0x899bc6,
    diffuse: 0.105,
    haze: 0x141c2c,
    density: 0.00194,
    beam: 560,
    portal: 0,
    window: 0.025,
  },
  rain: {
    sun: 0xd1d8d7,
    direct: 0.24,
    sky: 0xcbd4d4,
    diffuse: 1.43,
    haze: 0xa2b1b3,
    density: 0.00385,
    beam: 170,
    portal: 0.57,
    window: 0.46,
  },
  snow: {
    sun: 0xdbe5ea,
    direct: 0.32,
    sky: 0xe1ebf2,
    diffuse: 2.25,
    haze: 0xc2cfd7,
    density: 0.00345,
    beam: 90,
    portal: 0.83,
    window: 0.84,
  },
};

export function lighting(weather, s) {
  const profile = profiles[weather] ?? profiles.day;
  let shade = 0,
    glare = 0;
  for (const [entry, exit] of tunnels) {
    if (s <= entry - 11 || s >= exit + 14) continue;
    shade =
      MathUtils.smoothstep(s, entry - 11, entry + 16) *
      (1 - MathUtils.smoothstep(s, exit - 31, exit + 14));
    // The driver sees the bright portal long before daylight reaches the desk.
    glare =
      shade *
      MathUtils.smoothstep(s, exit - 500, exit - 180) *
      (weather === "night" ? 0 : weather === "dusk" ? 0.29 : 1);
    break;
  }
  return { profile, shade, glare, windowLight: profile.window * (1 - shade) };
}
