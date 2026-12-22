// Dimensions in metres. Positive local x points away from the track.
// Keep the complete compound level on a single tangent, including the yard.
export function drawSite({ x, s, side, type, w, d }, put) {
  const depot = type === "depot";
  const variant = Math.floor(s / 100) % 3;
  const block = (a, y, b, width, high, depth, c, material = "plain") =>
    put(
      x + side * a,
      y - 7.37,
      s + b,
      width,
      high,
      depth,
      c,
      material,
      0,
      0,
      undefined,
      true,
      0,
      s,
    );
  const concrete = 0xb3b2aa,
    metal = 0x8c959d,
    glass = 0x274359,
    trim = 0x252f3b,
    white = 0xf1f1eb;
  const body = depot
    ? [0x384251, 0x424954, 0x505660][variant]
    : [0xe1e5e5, 0xf0eee6, 0xdddeda][variant];
  const width = depot ? 48 + variant * 3 : 54,
    depth = depot ? 49 : 28,
    height = depot ? 14.8 + variant * 0.7 : 13.7;
  const cx = 5,
    cz = depot ? 7 : 3;
  const near = cx - width / 2,
    front = cz - depth / 2;
  block(0, -1.26, 0, w, 2.44, d, concrete);
  block(0, -0.05, 0, w - 0.35, 0.1, d - 0.35, 0x696e70);
  // Access drive, painted parking bays and kerbs.
  block(-49, -0.39, -29, 15, 0.75, 7, 0x777a79);
  for (let b of [-14, 21]) {
    block(-40, 0.09, b, 2, 0.18, 22, concrete);
    block(-40, 0.21, b, 1.72, 0.08, 21.65, 0x72804b);
    block(-40, 0.65, b, 0.98, 0.95, 20, 0x526537);
  }
  for (let i = 0; i < 12; i++) {
    const a = -16 + i * 3.1;
    block(a, 0.015, -36.6, 0.115, 0.025, 5.5, white);
    if (i === 11 || i % 4 === variant) continue;
    block(
      a + 1.55,
      0.49,
      -36.6,
      1.81,
      0.85,
      4.25,
      [white, trim, metal, 0x304965][i % 4],
    );
    block(a + 1.55, 1.13, -36.6, 1.58, 0.57, 2.59, glass);
    block(a + 1.55, 1.46, -36.6, 1.61, 0.1, 2.36, metal);
  }
  block(cx, height / 2, cz, width, height, depth, body, "cladding");
  block(cx, 0.48, cz, width + 0.28, 0.96, depth + 0.28, concrete);
  block(cx, height, cz, width + 0.46, 0.36, depth + 0.46, depot ? trim : metal);
  block(cx, height + 0.19, cz, width - 0.41, 0.1, depth - 0.41, 0x8b9294);
  // Recessed glass bands and aluminium mullions on the approach and track sides.
  function windows(y, mid, len, high, along = false) {
    const part = (u, z, l, h, thick, color) =>
      along
        ? block(near - 0.05, z, u, thick, h, l, color)
        : block(u, z, front - 0.05, l, h, thick, color);
    part(mid, y, len + 0.22, high + 0.23, 0.16, metal);
    part(mid, y, len, high, 0.21, glass);
    part(mid, y + high * 0.23, len, high * 0.42, 0.214, 0x43596b);
    part(mid, y - high * 0.5, len + 0.24, 0.095, 0.38, white);
    const count = Math.round(len / 1.65);
    for (let i = 0; i <= count; i++)
      part(
        mid - len / 2 + (len * i) / count,
        y,
        0.086,
        high + 0.14,
        0.32,
        0xc4c9c6,
      );
  }
  if (depot) {
    windows(height - 3.25, cx - width * 0.18, width * 0.64, 1.19);
    windows(height - 3.25, front + 3, 6, 1.19, true);
    windows(height - 3.25, cz + 6, 19 + variant * 3, 1.19, true);
    for (const z of [front + 7.8, cz + depth / 2 - 1.2]) {
      block(near - 0.18, height * 0.49, z, 0.27, height * 0.96, 0.23, metal);
    }
    windows(height - 3.74, cx + width * 0.33, 8.7, 2.18);
    windows(3.41, cx - 10, 13.5, 4.9);
    block(cx - 10, 6.21, front - 2.2, 17, 1.04, 4.6, trim);
    block(cx - 10, 0.5, front - 2, 17, 1, 4.2, concrete);
    for (let i = 0; i < 5; i++)
      block(
        cx - 10,
        0.45 - i * 0.1,
        front - 4.4 - i * 0.39,
        7,
        0.9 - i * 0.2,
        0.4,
        concrete,
      );
    // Loading apron with recessed shutters, dock seals and steel canopy.
    block(near - 2.6, 6.1, cz, 5.8, 0.32, depth - 4, metal);
    block(near - 1, 0.52, cz, 2.1, 1.04, depth - 4, concrete);
    for (let i = 0; i < 8; i++) {
      let b = cz - 17.5 + i * 5;
      block(near - 0.16, 3.22, b, 0.36, 4.49, 3.92, trim);
      block(near - 0.36, 3.16, b, 0.16, 4.15, 3.24, 0xb9bdbd, "shutter");
      for (let k of [-1, 1])
        block(near - 0.48, 2.94, b + k * 1.81, 0.22, 3.8, 0.104, 0xf1bb30);
    }
    block(near - 6, 2.36, cz + 7.5, 10.8, 3, 2.57, white);
    block(near - 12.42, 1.5, cz + 7.5, 2.2, 2.92, 2.48, 0x405d76);
    block(near - 12.45, 2.17, cz + 7.5, 2.27, 1.04, 2.52, trim);
    for (let j of [2, 9, 12.4])
      block(near - j, 0.51, cz + 7.5, 1, 0.99, 2.58, 0x26272b);
  } else {
    for (let y of [2.71, 6.95, 11.17]) {
      windows(y, cx - 12, 24, 2.24);
      windows(y, cx + 17, 15, 2.24);
      windows(y, cz, depth - 5, 2.24, true);
    }
    // Projecting stair core with a glazed lobby and covered entry.
    block(cx + 5, 7.26, front - 1.05, 7.6, 14.52, 2.58, 0xd1d5d5, "cladding");
    for (let y of [6.95, 11.17])
      block(cx + 5, y, front - 2.38, 2.75, 2.56, 0.15, glass);
    block(cx + 5, 2.11, front - 2.39, 4.77, 4.2, 0.15, glass);
    block(cx + 5, 4.29, front - 4.42, 10, 0.35, 5.12, white);
    for (let a of [1, 9])
      block(cx + a, 2.14, front - 6.6, 0.2, 4.26, 0.2, metal);
    block(-28, 1.84, -21, 5.5, 3.68, 4.7, white);
    block(-28, 2.29, -21, 5.63, 1.54, 4.81, glass);
    block(-28, 3.81, -21, 7, 0.36, 6.2, metal);
    block(11, 5.75, 27, 43, 11.5, 17, 0x96b0b2, "cladding");
    for (let a of [-4, 9, 19]) block(a, 12.32, 27, 4.3, 2.26, 5.4, metal);
  }
}
