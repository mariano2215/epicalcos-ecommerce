/**
 * En qué nivel de movimiento corre el sitio y qué efectos están prendidos.
 *
 *   completo   todo
 *   simple     equipo limitado o ahorro de datos: sin los efectos `simple: false`
 *   reducido   la persona pidió menos movimiento: ninguno, se ve el estado final
 *
 * `ajustar()` existe para /motion-lab: cambia intensidad, velocidad y encendido
 * en vivo sin tocar `config.js`. El sitio nunca la llama.
 */
import { useSyncExternalStore } from 'react';
import { MOTION, EFECTOS, IDS_EFECTOS } from './config.js';
import { precargarVuelo } from './vueloDiferido.js';

const hayWindow = typeof window !== 'undefined';
const mqReducido = hayWindow ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;

/** Puro: de lo que declara el navegador, el nivel. */
export function calcularNivel({ reducido, ahorro, memoria, nucleos } = {}) {
  if (reducido) return 'reducido';
  if (ahorro || (memoria && memoria <= 2) || (nucleos && nucleos <= 2)) return 'simple';
  return 'completo';
}

const leerNivel = () =>
  hayWindow
    ? calcularNivel({
        reducido: !!mqReducido?.matches,
        ahorro: !!navigator.connection?.saveData,
        memoria: navigator.deviceMemory,
        nucleos: navigator.hardwareConcurrency
      })
    : 'reducido';

let nivelActual = leerNivel();
let ajustes = { activo: undefined, intensidad: 1, velocidad: 1, nivel: null, efectos: {} };
let cache = new Map();
const oyentes = new Set();

export const nivel = () => ajustes.nivel || nivelActual;

/**
 * El efecto listo para usar: su config, si corre, y la intensidad y velocidad
 * finales. Devuelve el MISMO objeto mientras nada cambie (lo exige
 * `useSyncExternalStore`: uno nuevo por lectura es un render infinito).
 */
export function efecto(id) {
  if (cache.has(id)) return cache.get(id);
  const base = EFECTOS[id];
  const propio = ajustes.efectos[id] || {};
  const n = nivel();
  const prendido = (ajustes.activo ?? MOTION.activo) && (propio.activo ?? base.activo);
  const valor = {
    ...base,
    activo: Boolean(prendido && n !== 'reducido' && (n === 'completo' || base.simple)),
    nivel: n,
    intensidad: MOTION.intensidad * ajustes.intensidad * (propio.intensidad ?? 1),
    velocidad: MOTION.velocidad * ajustes.velocidad * (propio.velocidad ?? 1)
  };
  cache.set(id, valor);
  return valor;
}

/** Milisegundos con la velocidad aplicada. `ef` = lo que devuelve `efecto()`. */
export const ms = (valor, ef) => Math.round(valor / (ef?.velocidad || MOTION.velocidad * ajustes.velocidad || 1));

/** Las variables CSS que salen de la config. Puro: lo usa el test. */
export function variablesCss(m = MOTION, { intensidad = 1, velocidad = 1 } = {}) {
  const v = (m.velocidad || 1) * velocidad;
  const i = (m.intensidad ?? 1) * intensidad;
  const t = (x) => `${Math.round(x / v)}ms`;
  return {
    '--m-micro': t(m.duracion.micro),
    '--m-boton': t(m.duracion.boton),
    '--m-hover': t(m.duracion.hover),
    '--m-aparecer': t(m.duracion.aparecer),
    '--m-pagina': t(m.duracion.pagina),
    '--m-producto': t(m.duracion.producto),
    '--m-cine': t(m.duracion.cine),
    '--m-suave': m.curva.suave,
    '--m-corta': m.curva.corta,
    '--m-pega': m.curva.pega,
    '--m-resorte': m.curva.resorte,
    '--m-desplazamiento': `${Math.round(m.desplazamiento * i)}px`,
    '--m-presion': String(1 - (1 - m.presion) * i),
    '--m-perspectiva': `${m.perspectiva}px`,
    '--m-escala': String(1 + (EFECTOS.tilt.escala - 1) * i),
    '--m-escala-calco': String(1 + (EFECTOS.tilt.escalaCalco - 1) * i)
  };
}

function aplicar() {
  if (!hayWindow) return;
  const html = document.documentElement;
  for (const [k, v] of Object.entries(variablesCss(MOTION, ajustes))) html.style.setProperty(k, v);
  html.dataset.motion = nivel();
  // `data-m-<id>="off"` apaga también la parte que vive en el CSS.
  for (const id of IDS_EFECTOS) {
    if (efecto(id).activo) delete html.dataset[`m${id[0].toUpperCase()}${id.slice(1)}`];
    else html.dataset[`m${id[0].toUpperCase()}${id.slice(1)}`] = 'off';
  }
}

function avisar() {
  cache = new Map();
  aplicar();
  oyentes.forEach((f) => f());
}

export function suscribir(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** Solo para /motion-lab. */
export function ajustar(cambios) {
  ajustes = { ...ajustes, ...cambios, efectos: { ...ajustes.efectos, ...(cambios.efectos || {}) } };
  avisar();
}
export function restaurar() {
  ajustes = { activo: undefined, intensidad: 1, velocidad: 1, nivel: null, efectos: {} };
  avisar();
}

export const useEfecto = (id) => useSyncExternalStore(suscribir, () => efecto(id), () => efecto(id));

let iniciado = false;
/** Una vez, desde main.jsx, antes del primer render. */
export function iniciarMotion() {
  if (iniciado || !hayWindow) return;
  iniciado = true;
  aplicar();
  mqReducido?.addEventListener?.('change', () => {
    nivelActual = leerNivel();
    avisar();
  });
  // Lo que sigue al cursor y al scroll no hace falta para pintar: se baja en
  // reposo, así no compite con el LCP.
  const enReposo = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
  const cargar = () => {
    precargarVuelo();
    import('./parallax.js').then((m) => m.iniciarParallax()).catch(() => {});
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) {
      import('./puntero.js').then((m) => m.iniciarPuntero()).catch(() => {});
    }
  };
  if (document.readyState === 'complete') enReposo(cargar, { timeout: 3000 });
  else window.addEventListener('load', () => enReposo(cargar, { timeout: 3000 }), { once: true });
}
