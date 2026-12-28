/**
 * Minimum-cost assignment (Hungarian algorithm, O(rows² · cols)).
 * @param {number[][]} cost rows ≤ cols
 * @returns {number[]} the column chosen for each row (-1 if there are too few columns)
 */
export function assign(cost) {
  const n = cost.length;
  const m = cost[0]?.length ?? 0;
  if (n > m) return cost.map(() => -1);
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const rowOf = new Array(m + 1).fill(0);
  const prev = new Array(m + 1).fill(0);
  for (let row = 1; row <= n; row++) {
    rowOf[0] = row;
    let col = 0;
    const min = new Array(m + 1).fill(Infinity);
    const done = new Array(m + 1).fill(false);
    do {
      done[col] = true;
      const r = rowOf[col];
      let delta = Infinity;
      let next = 0;
      for (let j = 1; j <= m; j++) {
        if (done[j]) continue;
        const reduced = cost[r - 1][j - 1] - u[r] - v[j];
        if (reduced < min[j]) { min[j] = reduced; prev[j] = col; }
        if (min[j] < delta) { delta = min[j]; next = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (done[j]) { u[rowOf[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      }
      col = next;
    } while (rowOf[col] !== 0);
    while (col) { rowOf[col] = rowOf[prev[col]]; col = prev[col]; }
  }
  const out = new Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (rowOf[j]) out[rowOf[j] - 1] = j - 1;
  return out;
}
