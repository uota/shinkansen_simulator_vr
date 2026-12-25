// MPa, clockwise from twelve o'clock. Both pointers share the printed scale.
export const maxPressure = 1;
export const pressureDivisions = 50;
export function pressureAngle(mpa) {
  const fraction = Math.min(1, Math.max(0, mpa / maxPressure));
  return (fraction - 0.5) * ((4 * Math.PI) / 3);
}
