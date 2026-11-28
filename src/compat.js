// Chrome 61 的普通脚本能调用 DOM.append，但尚无以下三个原生方法。
if (!Element.prototype.replaceChildren) {
  Object.defineProperty(Element.prototype, 'replaceChildren', {
    configurable: true, writable: true,
    value(...children) {
      while (this.firstChild) this.removeChild(this.firstChild);
      this.append(...children);
    },
  });
}
if (!Array.prototype.flat) {
  Object.defineProperty(Array.prototype, 'flat', {
    configurable: true, writable: true,
    value(depth = 1) {
      const out = [];
      function append(array, left) {
        array.forEach(value => {
          if (left > 0 && Array.isArray(value)) append(value, left - 1);
          else out.push(value);
        });
      }
      append(this, Math.floor(depth));
      return out;
    },
  });
}
if (!Promise.prototype.finally) {
  Object.defineProperty(Promise.prototype, 'finally', {
    configurable: true, writable: true,
    value(done) {
      if (typeof done !== 'function') return this.then(done, done);
      return this.then(
        value => Promise.resolve(done()).then(() => value),
        error => Promise.resolve(done()).then(() => { throw error; }),
      );
    },
  });
}
