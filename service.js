export const pass = 31100,
  end = 62000,
  lineEnd = 80000;
export const serviceNames = {
  short: "区間速達",
  express: "速達",
  local: "各駅停車",
};
export function schedule(service) {
  const local = service === "local";
  // Distances refer to the stopping marker or the timing point on the through track.
  const calls = [
    {
      name: "中間駅",
      s: local ? pass + 125 : pass,
      stop: local,
      due: local ? 665 : 540,
      depart: local ? 700 : null,
    },
    {
      name: "中央駅",
      s: service === "express" ? end - 125 : end,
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
    profile.push([call.s - 3500, 160], [call.s - 1000, 75]);
    if (i >= current) profile.push([call.s - 300, 30], [call.s, 0]);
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
