// Intervals are aligned to the 100 m scenery tiles.
export const rivers = [
  { start: 3400, end: 3700, color: 0x627b85 },
  { start: 15400, end: 15900, color: 0x984938 },
  { start: 27200, end: 27500, color: 0x527772 },
  { start: 71900, end: 72400, color: 0x596f7a },
  { start: 45400, end: 45900, color: 0x50677e },
];
export const crossing = (s) => rivers.find((r) => s >= r.start && s < r.end);

// Local two-way roads. Both ends pass under the viaduct between the 25 m
// pier centres. Narrower offsets leave the recessed business yards clear.
export const streets = [
  [-500, 3300, 18.5, 59.5],
  [3800, 4900, 59.5, 18.5],
  [10100, 12700, 59.5, 18.5, 4.3],
  [13100, 15300, 18.5, 59.5, 5.6],
  [16100, 19300, 18.5, 59.5],
  [25800, 27100, 59.5, 18.5],
  [27600, 29800, 18.5, 59.5, 4.5],
  [30000, 33500, 59.5, 59.5],
  [33700, 35800, 59.5, 18.5, 5.2],
  [36100, 37300, 18.5, 59.5],
  [42900, 45300, 18.5, 59.5, 3.6],
  [51200, 54600, 59.5, 18.5],
  [54900, 57400, 18.5, 59.5, 5.1],
  [57800, 60000, 59.5, 18.5],
  [60100, 64500, 59.5, 59.5],
  [72800, 75600, 59.5, 59.5, 4.7],
  [75800, 81600, 59.5, 59.5],
].map(([start, end, left, right, rise = 0]) => ({
  start: start + 37.5,
  end: end - 37.5,
  left: 2.15 - left,
  right: 2.15 + right,
  rise,
}));
export const overpasses = [2475, 14975, 33175, 52075, 63975, 76075];
export const streetAt = (s) =>
  streets.find((r) => s >= r.start - 37.5 && s < r.end + 37.5);
export function onRoad(x, s, w, d) {
  if (overpasses.some((z) => Math.abs(z - s) < 6 + d / 2)) return true;
  const r = streetAt(s);
  if (!r) return false;
  const margin = r.rise && Math.abs(x - 2.15) > 32 ? 8.5 : 5;
  if (x + w / 2 < r.left - margin || x - w / 2 > r.right + margin) return false;
  const toEnd = Math.min(s - r.start, r.end - s);
  if (toEnd < -5 - d / 2) return false;
  if (Math.min(Math.abs(x - r.left), Math.abs(x - r.right)) < margin + w / 2)
    return true;
  // Reserve the turning arcs too.
  return toEnd < 15 + d / 2;
}
// Opposing services run independently of the player's speed. A fixed clock
// maintains their positions through pauses and changes of starting point.
export const services = [
  [3750, 106, 220],
  [15595, 323, 300],
  [30900, 536, 295],
  [45580, 717, 310],
  [72150, 1140, 270],
  [57200, 892, 260],
].map(([meet, time, speed]) => ({ meet, time, v: speed / 3.6 }));
export const carLength = 25;
export function approaching(t) {
  let nearest = null;
  for (const service of services) {
    const front = service.meet + (service.time - t.time) * service.v;
    const delta = front - t.s;
    if (delta < -530 || delta > 1080) continue;
    if (!nearest || Math.abs(delta) < Math.abs(nearest.delta))
      nearest = { front, delta, v: service.v };
  }
  return nearest;
}
