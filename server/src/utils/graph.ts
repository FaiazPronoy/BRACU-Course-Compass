// A course points at its prerequisites, so the catalogue is a directed graph
// that must stay acyclic: a loop would make those courses impossible to take.
export type Graph = Record<string, string[]>;

/** Depth-first search with three colours. Returns one loop as a path, or null. O(V + E). */
export function findCycle(graph: Graph): string[] | null {
  const state = new Map<string, 'open' | 'done'>();
  const path: string[] = [];

  const visit = (node: string): string[] | null => {
    if (state.get(node) === 'done') return null;
    if (state.get(node) === 'open') return [...path.slice(path.indexOf(node)), node];
    state.set(node, 'open');
    path.push(node);
    for (const next of graph[node] ?? []) {
      const found = visit(next);
      if (found) return found;
    }
    path.pop();
    state.set(node, 'done');
    return null;
  };

  for (const node of Object.keys(graph)) {
    const found = visit(node);
    if (found) return found;
  }
  return null;
}

/** Kahn's algorithm: every prerequisite comes before the course. Null if there is a loop. */
export function topoOrder(graph: Graph): string[] | null {
  const nodes = Object.keys(graph);
  const known = new Set(nodes);
  const waiting = new Map(nodes.map((n) => [n, graph[n].filter((p) => known.has(p)).length]));
  const unlocks = new Map<string, string[]>();
  for (const n of nodes) for (const p of graph[n]) if (known.has(p)) unlocks.set(p, [...(unlocks.get(p) ?? []), n]);

  const ready = nodes.filter((n) => waiting.get(n) === 0).sort();
  const order: string[] = [];
  while (ready.length) {
    const n = ready.shift()!;
    order.push(n);
    for (const next of unlocks.get(n) ?? []) {
      waiting.set(next, waiting.get(next)! - 1);
      if (waiting.get(next) === 0) ready.push(next);
    }
  }
  return order.length === nodes.length ? order : null;
}
