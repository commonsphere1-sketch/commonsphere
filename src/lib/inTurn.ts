/** The first of each region, by rank, then the second of each, and on, so that no part of the world waits behind another. `list` is in its order already. */
export function inTurn<T extends { rank: number; continent: string }>(list: T[]): T[] {
  const n = new Map<string, number>();
  return list
    .map((x) => {
      const round = n.get(x.continent) ?? 0;
      n.set(x.continent, round + 1);
      return { x, round };
    })
    .sort((a, b) => a.round - b.round || a.x.rank - b.x.rank)
    .map(({ x }) => x);
}
