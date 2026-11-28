import packed from '../generated/directions.json' with { type: 'json' };
const bytes = atob(packed.signed);
export const roundabouts = new Set(packed.round);
export function roadDirection(id) {
  const bits = (bytes.charCodeAt(id >> 2) >> ((id % 4) * 2)) & 3;
  return bits === 2 ? -1 : bits;
}

export function singleLane(edge) {
  return roundabouts.has(edge.id) || (roadDirection(edge.id) !== 0 && edge.attr[3] === 1);
}
