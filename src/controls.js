export function controls(canvas) {
  const keys = new Set(),
    touch = { steer: 0, gas: 0, brake: 0 },
    pointers = new Map();
  const state = { orbit: 0, tilt: 0, drag: false };
  const allowed = [
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Space',
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
  ];
  addEventListener('keydown', (e) => {
    if (allowed.includes(e.code)) {
      keys.add(e.code);
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  function reset() {
    keys.clear();
    pointers.clear();
    touch.hand = touch.gas = touch.brake = touch.steer = 0;
    state.drag = false;
  }
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
  for (const btn of document.querySelectorAll('[data-key]')) {
    btn.onpointerdown = (e) => {
      btn.setPointerCapture(e.pointerId);
      touch[btn.dataset.key] = 1;
    };
    btn.onlostpointercapture = () => {
      touch[btn.dataset.key] = 0;
    };
  }
  canvas.onpointerdown = (e) => {
    const steer = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, steer, orbit: state.orbit, tilt: state.tilt });
    if (!steer) state.drag = true;
  };
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (p.steer) touch.steer = Math.max(-1, Math.min(1, dx / 62));
    else {
      state.orbit = p.orbit - (dx / innerWidth) * 6.28;
      state.tilt = Math.max(-0.25, Math.min(0.9, p.tilt + (dy / innerHeight) * 2));
    }
  };
  canvas.onlostpointercapture = (e) => {
    const p = pointers.get(e.pointerId);
    if (p && p.steer) touch.steer = 0;
    pointers.delete(e.pointerId);
    state.drag = Array.from(pointers.values()).some((p) => !p.steer);
  };
  return {
    state,
    reset,
    read: () => ({
      gas: touch.gas || Number(keys.has('KeyW') || keys.has('ArrowUp')),
      brake: touch.brake || Number(keys.has('KeyS') || keys.has('ArrowDown')),
      steer:
        touch.steer ||
        Number(keys.has('KeyD') || keys.has('ArrowRight')) -
          Number(keys.has('KeyA') || keys.has('ArrowLeft')),
      hand: touch.hand || keys.has('Space'),
    }),
  };
}
