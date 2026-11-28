import { decodeLine, encodeLine } from '../../src/world/line-codec.js';

// OSM 的采集分段并不都是路口。相邻两边属性完全相同时，保留形状并移除二度中间节点。
export function joinRoads(nodes, edges, attrs) {
  const incident = nodes.map(() => []);
  edges.forEach(([a, b], i) => {
    incident[a].push(i);
    incident[b].push(i);
  });
  const mergeable = incident.map((list) => list.length === 2 && edges[list[0]][2] === edges[list[1]][2]);
  const seen = new Uint8Array(edges.length),
    ids = new Map(),
    ends = [],
    joined = [],
    classes = new Map(),
    classified = [];
  function end(id) {
    if (!ids.has(id)) {
      ids.set(id, ends.length);
      ends.push(nodes[id]);
    }
    return ids.get(id);
  }
  function walk(first, start) {
    let i = first,
      at = start;
    const points = [nodes[start]];
    const tags = [];
    while (!seen[i]) {
      seen[i] = 1;
      const [a, b, , line] = edges[i],
        middle = decodeLine(line, ...nodes[a]);
      if (at !== a) middle.reverse();
      at = at === a ? b : a;
      for (const p of middle) points.push(p);
      for (let j = 0; j <= middle.length; j++) tags.push(edges[i][4]);
      points.push(nodes[at]);
      if (!mergeable[at]) break;
      const [left, right] = incident[at];
      i = i === left ? right : left;
    }
    // 合并条件沿用原始拓扑，城镇宽度取合并后中段的 OSM highway。
    const attrId = edges[first][2];
    const highway = tags[tags.length >> 1];
    const key = attrId + '/' + highway;
    if (!classes.has(key)) {
      classes.set(key, classified.length);
      classified.push([...attrs[attrId], highway]);
    }
    joined.push([end(start), end(at), classes.get(key), encodeLine(points.slice(1, -1), ...points[0])]);
  }
  edges.forEach(([a, b], i) => {
    if (!seen[i] && (!mergeable[a] || !mergeable[b])) walk(i, mergeable[a] ? b : a);
  });
  edges.forEach(([a], i) => {
    if (!seen[i]) walk(i, a);
  });
  return { nodes: encodeLine(ends), attrs: classified, edges: joined };
}
