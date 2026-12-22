// Intervals are aligned to the 100 m scenery tiles.
export const rivers = [
  { start: 3400, end: 3700, color: 0x627b85 },
  { start: 15400, end: 15900, color: 0x984938 },
  { start: 27200, end: 27500, color: 0x527772 },
  { start: 45400, end: 45900, color: 0x50677e },
];
export const crossing = (s) => rivers.find((r) => s >= r.start && s < r.end);
// Opposing services run independently of the player's speed. A fixed clock
// maintains their positions through pauses and changes of starting point.
export const services = [
  [3750, 106, 220],
  [15595, 323, 300],
  [30900, 536, 295],
  [45580, 717, 310],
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
