import records from '../../docs/data/landmarks.json' with { type: 'json' };
import { project, convergence } from '../world/projection.js';

const rewards = ['box', 'camper', 'coupe', 'classic', 'D', 'C', 'pickup', 'open', 'awd', 'B', 'gt', 'buggy'];
export const relicModels = new Map(
  records.filter((s) => s.kind === 'relic').map((s, i) => [s.id, rewards[i]]),
);
export const springs = records
  .filter((s) => s.kind === 'hotspring')
  .map((s) => {
    const [x, y] = project(s.lat, s.lon);
    const angle = Math.PI - ((s.facing_deg - convergence(s.lon)) * Math.PI) / 180;
    return { x, y, r: Math.max(2, s.size.width_m * 0.5), cs: Math.cos(angle), sn: Math.sin(angle) };
  });
