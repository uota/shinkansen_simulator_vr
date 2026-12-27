import { markerOffset, platformHalf, protectionOffset, throat } from "./service.js";
export { platformHalf, throat };
import { pass, end, lineEnd } from "./train.js";
export const stations = [
  { center: -125, stop: true },
  { center: pass, stop: false },
  { center: end - 125, stop: true },
  { center: lineEnd - 125, stop: true },
];
export const turnoutLength = 71,
  lead = 145;
// 55 m curved switch lead into a 1:18 tangent, then the reverse curve.
// Both end slopes are zero. The first 71 m represent the turnout proper.
export function separation(u) {
  if (u <= 0) return 0;
  if (u < 55) return (u * u) / (2 * 55 * 18);
  if (u <= 90) return (u - 27.5) / 18;
  if (u < lead) return 5 - separation(lead - u);
  return 5;
}
export function layout(s, train) {
  const station = stations.find((a) => Math.abs(s - a.center) < throat + 120);
  if (!station)
    return { offset: 0, spread: 0, platform: false, u: -Infinity, route: 0 };
  const delta = s - station.center,
    u = throat - Math.abs(delta);
  const offset = separation(u),
    spread = 5 * Math.min(1, (u + 120) / 120);
  return {
    station,
    offset,
    spread,
    platform: Math.abs(delta) < platformHalf,
    u,
    route: (train ? train.stopsAt(station.center) : station.stop) ? -offset : 0,
  };
}
export const routeOffset = (s, train) => layout(s, train).route;
export const boards = [
  ...[pass, end, lineEnd].map((s) => ({
    s: s - 3000,
    x: -2.76,
    kind: "approach",
  })),
  ...stations.map(({ center }) => ({
    s: center + markerOffset,
    x: -7.28,
    kind: "stop",
  })),
  ...stations.map(({ center }) => ({
    s: center + markerOffset + protectionOffset,
    x: -separation(throat - markerOffset - protectionOffset) - 2.28,
    kind: "protection",
  })),
];
export const numberBoard = (s) => {
  const { station, platform } = layout(s);
  return (
    platform &&
    Math.abs(Math.round(s - 2.5) - Math.round(station.center / 10) * 10) %
      140 ===
      0
  );
};
