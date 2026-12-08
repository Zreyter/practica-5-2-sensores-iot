// Configuración pública: nunca incluir credenciales. IDs y códigos son distintos.
export const config = Object.freeze({
  api: 'https://cape-landside-tidy.ngrok-free.dev', vehicle: 1,
  timeoutMs: 6000, staleMs: 650, stableMs: 250, filter: .24,
  tracksDeadzone: 10, cabinDeadzone: 15, hysteresis: 3,
  shakeThreshold: 5, shakeMinMs: 100, shakeMaxMs: 300,
  shakeLockMs: 800, pulseMs: 500,
});
export const actions = Object.freeze({
  forward: 'Avanzar', backward: 'Retroceder', left: 'Orugas izquierda', right: 'Orugas derecha',
  cabinLeft: 'Cabina izquierda', cabinRight: 'Cabina derecha', up: 'Subir pala', down: 'Bajar pala',
});
// Solo desplazamiento documentado. No equiparar agarrar/soltar con subir/bajar.
export const initialMapping = { stop: 0, forward: 2, backward: 3, left: 10, right: 13,
  cabinLeft: null, cabinRight: null, up: null, down: null };
