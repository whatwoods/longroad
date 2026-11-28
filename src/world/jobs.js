// 每个生成器在短行或短路段后交还执行权，所有驾驶期工作共用同一份帧预算。
export class Jobs {
  constructor() {
    this.queue = [];
    this.peak = 0;
    this.last = 0;
    this.totals = {};
    this.slowest = {};
  }
  add(generator, priority = 0, label = 'generate', owner) {
    // 移动窗口只需最新原点。移除旧任务，避免车已驶离后仍保留整条待生成队列。
    if (owner) {
      const index = this.queue.findIndex((job) => job.owner === owner);
      if (index >= 0) {
        const [old] = this.queue.splice(index, 1);
        old.generator.return();
        old.resolve();
      }
    }
    return new Promise((resolve, reject) => {
      const job = { generator, priority, label, owner, resolve, reject };
      const index = this.queue.findIndex((other) => other.priority < priority);
      if (index < 0) this.queue.push(job);
      else this.queue.splice(index, 0, job);
      if (this.wake) this.wake();
    });
  }
  run(budget = 0.65) {
    const start = performance.now();
    while (this.queue.length && performance.now() - start < budget) {
      const job = this.queue[0];
      try {
        const before = performance.now(),
          r = job.generator.next(),
          elapsed = performance.now() - before;
        this.totals[job.label] = (this.totals[job.label] || 0) + elapsed;
        this.slowest[job.label] = Math.max(this.slowest[job.label] || 0, elapsed);
        if (r.done) {
          this.queue.shift();
          job.resolve(r.value);
        }
      } catch (error) {
        this.queue.shift();
        job.reject(error);
      }
    }
    this.last = performance.now() - start;
    this.peak = Math.max(this.last, this.peak);
  }
}
