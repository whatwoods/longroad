import { award, reward } from './progress.js';
export const challengeNames = { speed: '测速点', zone: '区间测速', drift: '漂移段', jump: '飞跃点' };
export class Challenges {
  constructor(progress, notify) {
    this.p = progress;
    this.notify = notify;
    this.active = null;
    this.last = null;
  }
  step(dt, car, items) {
    const speed = Math.abs(car.speed),
      active = this.active;
    if (active) {
      const c = active.item,
        from = Math.hypot(car.x - c.start[0], car.y - c.start[1]);
      active.time += dt;
      if (c.type === 'drift' && speed > 5) active.score += speed * car.slip * dt * 6;
      if (c.type === 'jump') {
        if (car.air) active.air += speed * dt;
        if ((active.air > 0 && !car.air) || from > 100 || active.time > 8) this.finish(c, active.air);
      } else if (Math.hypot(car.x - c.end[0], car.y - c.end[1]) < 15 && from > 25) {
        this.finish(c, c.type === 'zone' ? (c.length / active.time) * 3.6 : active.score);
      } else if (from > c.length * 1.7 || active.time > 90) this.active = null;
      return;
    }
    if (this.last && Math.hypot(car.x - this.last.start[0], car.y - this.last.start[1]) > 80)
      this.last = null;
    if (speed < 4) return;
    for (const c of items) {
      if (this.last === c || Math.hypot(car.x - c.start[0], car.y - c.start[1]) > 15) continue;
      this.last = c;
      if (c.type === 'speed') this.finish(c, speed * 3.6);
      else {
        this.active = { item: c, time: 0, score: 0, air: 0 };
        if (c.type === 'jump' && Number.isFinite(car.vz) && speed > 14) {
          car.vz = Math.max(car.vz, Math.min(5.5, speed * 0.115));
        }
      }
      break;
    }
  }
  finish(c, value) {
    this.active = null;
    const stars = c.stars.filter((v) => value >= v).length,
      old = this.p.best[c.id];
    const score = Math.round(value * 10) / 10;
    if (!old || score > old.score) this.p.best[c.id] = { score, stars };
    if (stars > (old?.stars || 0)) award(this.p, c.type, (stars - (old?.stars || 0)) / 3);
    this.notify(
      challengeNames[c.type],
      '★'.repeat(stars) + '☆'.repeat(3 - stars) + '　PB ' + this.p.best[c.id].score,
      2,
    );
  }
}
export class Combo {
  constructor() {
    this.reset();
    this.last = '';
    this.offTime = 0;
    this.air = 0;
    this.nearId = null;
  }
  reset() {
    this.points = 0;
    this.multiplier = 0;
    this.timer = 0;
    this.kind = '';
    this.interval = 0;
  }
  add(kind, base) {
    this.kind = kind;
    this.multiplier = Math.min(5, this.multiplier ? this.multiplier + 0.25 : 1);
    this.points += Math.round(base * this.multiplier);
    this.timer = 3.5;
  }
  step(dt, car, p, near) {
    const v = Math.abs(car.speed);
    if (car.impact > 0.48) {
      this.reset();
      return;
    }
    this.timer -= dt;
    this.interval -= dt;
    if (this.points && this.timer <= 0) {
      reward(p, 0, Math.ceil(this.points / 22));
      p.topChain = Math.max(p.topChain, this.points);
      this.banked?.(this.points);
      this.reset();
    }
    if (car.air) this.air += dt;
    else if (this.air) {
      if (this.air > 0.22) {
        this.add('飞跃', this.air * v * 6);
        p.jumps++;
      }
      this.air = 0;
    }
    const kind = car.slip > 0.22 && v > 7 ? '漂移' : !car.hit && v > 50 / 3.6 ? '越野' : '';
    if (kind && this.interval <= 0) {
      this.add(kind, Math.max(12, v * 1.4));
      this.interval = 1.15;
    }
    if (near && near.id !== this.nearId) {
      this.add('擦身而过', 130);
      p.near++;
    }
    this.nearId = near?.id;
  }
}
