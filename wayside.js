// Fixed sites in route metres so adjacent streamed tiles meet at their boundaries.
export function wayside(start, put) {
  if (start >= 65000 && start < 68400) {
    for (let n = 0; n < 100; n += 10) {
      const s = start + n + 5;
      for (const side of [-1, 1]) {
        put(2.15 + side * 6.25, -0.03, s, 0.52, 0.25, 9.97, 0xaaa69a);
        put(2.15 + side * 6.25, 0.1, s, 0.23, 0.02, 9.94, 0x46453f);
      }
    }
  }
  if (start === 68300) {
    // Perforated portal hood. Open bays along both sides admit strips of daylight.
    for (let bay = 0; bay < 9; bay++) {
      const s = 68349 + bay * 6;
      put(2.15, 8.8, s, 12.9, 0.62, 6.04, 0xb4b1a6, "concrete");
      for (const side of [-1, 1]) {
        const x = 2.15 + side * 6.2;
        put(x, 2.0, s, 0.48, 4.1, 6.04, 0xaaa89f, "concrete");
        put(x, 6.3, s + 2.35, 0.48, 4.6, 1.32, 0xa6a398, "concrete");
        put(x, 8.13, s, 0.48, 0.78, 6.04, 0xb2ada3, "concrete");
      }
      if (bay % 4 === 0)
        for (const x of [0, 4.3]) {
          put(x, 7.05, s, 0.1, 2.89, 0.1, 0x6f7776);
          put(x, 5.51, s, 1.06, 0.1, 0.1, 0x686c6b);
        }
    }
  }
  if (start !== 64600) return;
  // Fenced feeder compound at the edge of the urban viaduct.
  const s = start + 50;
  put(-38, -8.32, s, 36, 0.48, 67, 0xa39f92);
  for (const x of [-55.5, -20.5]) {
    for (let dz = -32; dz <= 32; dz += 4)
      put(x, -6.98, s + dz, 0.11, 2.32, 0.11, 0x697771);
    for (const y of [-7.8, -7.2, -6.58, -5.93])
      put(x, y, s, 0.06, 0.055, 64, 0x74867c);
  }
  for (const dz of [-32, 32])
    for (const y of [-7.8, -7.2, -6.58, -5.93])
      put(-38, y, s + dz, 35, 0.055, 0.07, 0x74867c);
  put(-45, -5.61, s + 14, 13, 5, 24, 0xc5c6b9, "cladding");
  for (const dz of [-20, -8, 4]) {
    put(-32, -6.13, s + dz, 7, 3.91, 5.4, 0x717d76);
    for (let k = -3; k <= 3; k++)
      put(-32 + k * 0.85, -6.2, s + dz - 2.82, 0.31, 3.46, 0.46, 0x536258);
    for (const x of [-34, -30]) {
      put(x, -2.65, s + dz, 0.31, 3.1, 0.31, 0x5b5851);
      for (let j = 0; j < 9; j++)
        put(x, -3.98 + j * 0.32, s + dz, 0.74, 0.12, 0.74, 0xc8c1a9);
    }
  }
  for (const x of [-36, -23]) put(x, -2.3, s - 23, 0.39, 11.8, 0.39, 0x697572);
  put(-29.5, 3.54, s - 23, 13.7, 0.46, 0.42, 0x566660);
  // Inclined feeder span terminates on a separate line-side mast.
  put(-6.3, 0, s - 23, 0.36, 16.4, 0.36, 0x959691);
  put(-14.65, 5.81, s - 23, 17.38, 0.08, 0.08, 0x363c3e, "plain", 0.266);
  put(-4.8, 7.83, s - 23, 3.18, 0.11, 0.12, 0x636968);
}
