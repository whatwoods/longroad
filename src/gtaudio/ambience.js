// 声源共用持续噪声，移动时只平滑更新滤波和增益。
export function ambience(ctx, master, engine, white, brown) {
  function band(source, type, frequency, q) {
    const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    return gain.gain;
  }
  const wet = band(white, 'bandpass', 1700, .48);
  const surf = band(brown, 'lowpass', 780, .55);
  const foam = band(white, 'bandpass', 1500, .55);
  const stream = band(white, 'lowpass', 2800, .65);
  const delay = ctx.createDelay(.3), echo = ctx.createGain();
  delay.delayTime.value = .115;
  echo.gain.value = 0;
  engine.connect(delay);
  delay.connect(echo);
  echo.connect(master);
  return tel => {
    const t = ctx.currentTime, phase = .5 + .5 * Math.sin(t * .85);
    const sea = tel.surf || 0;
    surf.setTargetAtTime(sea * (.09 + .16 * phase), t, .22);
    foam.setTargetAtTime(sea * .16 * phase ** 3, t, .28);
    stream.setTargetAtTime((tel.stream || 0) * .15, t, .15);
    wet.setTargetAtTime((tel.wet || 0) * Math.min(.5, (tel.speed || 0) * .055), t, .055);
    echo.gain.setTargetAtTime(tel.cover ? .34 : 0, t, .12);
  };
}
