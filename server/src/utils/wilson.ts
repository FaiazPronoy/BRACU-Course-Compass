/**
 * Lower bound of the Wilson score interval at 95% confidence. It ranks by how sure
 * we can be that people find something good, so 90 of 100 beats 1 of 1.
 */
export function wilsonLower(positive: number, total: number, z = 1.96) {
  if (total <= 0) return 0;
  const p = positive / total;
  const z2 = z * z;
  const centre = p + z2 / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total);
  return (centre - margin) / (1 + z2 / total);
}
