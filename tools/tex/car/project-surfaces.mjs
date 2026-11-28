import { writeFileSync } from 'node:fs';
import { carGeometry } from '../../../src/fleet.js';
import { cars } from '../../../src/drivetrain.js';

function encode(array) {
  return Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64');
}

function surface(name, geometry, hub) {
  const positions = geometry.attributes.position.array.slice();
  if (hub) {
    // The runtime mirrors the shared right wheel across the left wheel's pivot.
    for (let vertex = 0; vertex < positions.length; vertex += 3) {
      positions[vertex] = positions[vertex] * Math.sign(hub.x) + hub.x;
      positions[vertex + 1] += hub.y;
      positions[vertex + 2] += hub.z;
    }
  }
  return [name, encode(positions), encode(Uint32Array.from(geometry.index.array))];
}

const models = {};
for (const id of Object.keys(cars)) {
  const iterator = carGeometry(id);
  let next;
  do {
    next = iterator.next();
  } while (!next.done);

  const { geo, wheelGeo, wheels } = next.value;
  const parts = Object.entries(geo).map(([name, geometry]) => surface(name, geometry));
  for (const hub of wheels) {
    for (const geometry of Object.values(wheelGeo)) parts.push(surface('wheel', geometry, hub));
  }
  models[id] = { parts, hubs: wheels.map(({ x, y, z, R }) => [x, y, z, R]) };
}
writeFileSync(process.argv[2], JSON.stringify(models));
