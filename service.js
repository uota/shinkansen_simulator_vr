export const pass = 31100,
  end = 62000,
  lineEnd = 80000;
// Route geometry, in metres. The protection point is beyond the platform.
export const platformHalf = 205,
  markerOffset = 125;
// Leave 110 m to the switch tip, where the two track centres are still 4.38 m apart.
export const throat = 425;
export const protectionOffset = throat - markerOffset - 110;
export const serviceNames = {
  short: "区間速達",
  express: "速達",
  local: "各駅停車",
};
// Times in seconds from departure, including intermediate dwell.
export const diagrams = {
  standard: { weather: "day", lead: 0 },
  morning: {
    weather: "day",
    origin: 7 * 3600 + 10 * 60,
    lead: 320,
    express: [485, 845, 1215],
    short: [485, 990],
    local: [640, 675, 1310, 1345, 1830],
  },
  evening: {
    weather: "dusk",
    origin: 17 * 3600 + 30 * 60,
    lead: 175,
    express: [495, 900, 1310],
    short: [495, 1005],
    local: [645, 680, 1320, 1355, 1845],
  },
  wet: {
    weather: "rain",
    origin: 13 * 3600 + 45 * 60,
    lead: 110,
    express: [510, 940, 1375],
    short: [510, 1025],
    local: [655, 690, 1340, 1375, 1870],
  },
};
export function schedule(service, diagram = "standard") {
  const local = service === "local";
  // Distances refer to the stopping marker or the timing point on the through track.
  const calls = [
    {
      name: "中間駅",
      s: local ? pass + markerOffset : pass,
      stop: local,
      due: local ? 665 : 540,
      depart: local ? 700 : null,
    },
    {
      name: "中央駅",
      s: service === "express" ? end - markerOffset : end,
      stop: service !== "express",
      due: local ? 1360 : service === "short" ? 1065 : 1030,
      depart: local ? 1395 : null,
    },
  ];
  if (service !== "short")
    calls.push({
      name: "盆地駅",
      s: lineEnd,
      stop: true,
      due: local ? 1900 : 1505,
      depart: null,
    });
  const times = diagrams[diagram][service];
  if (times) {
    let i = 0;
    for (const call of calls) {
      call.due = times[i++];
      if (call.depart !== null) call.depart = times[i++];
    }
  }
  return calls.map((call) => ({ ...call, actual: null, left: null }));
}
export function serviceLimits(calls, current = 0) {
  const profile = [
    [0, 80],
    [700, 160],
    [2400, 275],
    [5100, 320],
  ];
  for (let i = 0; i < calls.length; i++) {
    const call = calls[i];
    if (!call.stop) continue;
    profile.push([call.s - 1000, 75]);
    if (i >= current) profile.push([call.s + protectionOffset, 0]);
    if (call.depart !== null)
      profile.push(
        [call.s + 680, 160],
        [call.s + 1600, 275],
        [call.s + 3000, 320],
      );
  }
  return profile;
}
// Rear of the preceding train at Central, then accelerating towards the basin.
export function leadingRear(time) {
  const moving = Math.max(0, time - 907),
    accelerating = Math.min(moving, 150);
  return 61625 + 0.25 * accelerating ** 2 + Math.max(0, moving - 150) * 75;
}
