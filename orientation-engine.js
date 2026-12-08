export const finite = v => typeof v === 'number' && Number.isFinite(v);
export const circular = angle => ((angle + 180) % 360 + 360) % 360 - 180;
export function validOrientation(s) {
  return !!s && ['alpha','beta','gamma','t'].every(k => finite(s[k])) &&
    s.alpha >= 0 && s.alpha <= 360 && Math.abs(s.beta) <= 180 && Math.abs(s.gamma) <= 90 && (s.screen === undefined || s.screen === 0);
}
export function relative(s, neutral) {
  if (!validOrientation(s) || !validOrientation(neutral)) return null;
  return { alpha: circular(s.alpha-neutral.alpha), beta: circular(s.beta-neutral.beta),
    gamma: circular(s.gamma-neutral.gamma) };
}
export function smooth(previous, value, amount = .24) {
  if (!previous) return { ...value };
  return Object.fromEntries(['alpha','beta','gamma'].map(k =>
    [k, circular(previous[k] + amount*circular(value[k]-previous[k]))]));
}
// Pura: no DOM, reloj, filtros persistentes, códigos ni red.
export function orientationCandidate(angles, settings, previous = null) {
  if (!angles || !['alpha','beta','gamma'].every(k => finite(angles[k]))) return { action: 'stop', invalid: true };
  const { tracksDeadzone: d, cabinDeadzone: c, hysteresis: h } = settings;
  const axes = [
    ['beta', d, 'forward', 'backward'], ['gamma', d, 'left', 'right'],
    ['alpha', c, 'cabinLeft', 'cabinRight'],
  ];
  const hits = [];
  for (const [axis, threshold, negative, positive] of axes) {
    const active = previous === negative || previous === positive;
    if (Math.abs(angles[axis]) > threshold - (active ? h : 0))
      hits.push(angles[axis] < 0 ? negative : positive);
  }
  return hits.length > 1 ? { action:'stop', conflict:true } : { action:hits[0] || 'stop' };
}
