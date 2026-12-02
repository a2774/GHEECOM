/**
 * An SVG path through the points as a smooth curve that never swings above or below the points
 * around it (monotone cubic interpolation, Fritsch–Carlson). A day with no orders stays on the zero
 * line instead of dipping below it, which a plain smooth curve would do.
 */
export function smoothPath(xs: number[], ys: number[]): string {
  const n = Math.min(xs.length, ys.length);
  if (n === 0) return "";
  const point = (i: number) => `${xs[i].toFixed(1)},${ys[i].toFixed(1)}`;
  if (n < 3) return xs.slice(0, n).map((_, i) => `${i === 0 ? "M" : "L"}${point(i)}`).join(" ");

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    dx.push(xs[i + 1] - xs[i]);
    slope.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  }

  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i += 1) {
    tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  tangent.push(slope[n - 2]);

  for (let i = 0; i < n - 1; i += 1) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const length = a * a + b * b;
    if (length > 9) {
      const scale = 3 / Math.sqrt(length);
      tangent[i] = scale * a * slope[i];
      tangent[i + 1] = scale * b * slope[i];
    }
  }

  let path = `M${point(0)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const third = dx[i] / 3;
    const c1 = `${(xs[i] + third).toFixed(1)},${(ys[i] + tangent[i] * third).toFixed(1)}`;
    const c2 = `${(xs[i + 1] - third).toFixed(1)},${(ys[i + 1] - tangent[i + 1] * third).toFixed(1)}`;
    path += ` C${c1} ${c2} ${point(i + 1)}`;
  }
  return path;
}
