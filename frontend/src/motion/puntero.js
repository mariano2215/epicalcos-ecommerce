/**
 * Todo lo que sigue al cursor (efectos 05, 12 y 13 nivel 1), con UN solo
 * escucha para el sitio entero.
 *
 * Una categoría tiene hasta 390 tarjetas: con un listener y un estado por
 * tarjeta, inclinar el catálogo costaría memoria y renders aunque nadie lo
 * toque. Acá la tarjeta solo lleva un atributo y el controlador busca cuál
 * tiene debajo. Quieto, no corre nada.
 *
 *   data-tilt            inclina el elemento (y mueve su luz)
 *   data-tilt="calco"    la mitad: la tarjeta de una calco además se despega
 *   data-magnetico       el hijo `.magnetico__cara` se acerca al cursor; el
 *                        elemento —el área de clic— no se mueve
 *   data-peel            levanta la punta de la calco
 *
 * Se baja en reposo y solo si hay un mouse (ver `iniciarMotion`).
 */
import { MOTION } from './config.js';
import { efecto } from './estado.js';
import { crearPelado } from './pelado.js';

/** Inclinación para un cursor en (nx, ny), de -1 a 1. Puro. */
export function inclinacion(nx, ny, { rotX, rotY, intensidad = 1 }) {
  const l = (v) => Math.max(-1, Math.min(1, v));
  return { rx: -l(ny) * rotX * intensidad, ry: l(nx) * rotY * intensidad };
}

/** Desplazamiento del botón: crece con la distancia al centro y nunca pasa de `maxPx`. Puro. */
export function atraccion(nx, ny, { maxPx, intensidad = 1 }) {
  const largo = Math.hypot(nx, ny) || 1;
  const f = Math.min(1, largo) * Math.min(8, maxPx * intensidad);
  return { x: (nx / largo) * f, y: (ny / largo) * f };
}

const activos = new Map(); // elemento → { objetivo, valor, pintar, terminar }
let cuadro = 0;

function correr() {
  cuadro = 0;
  let sigue = false;
  for (const [el, a] of activos) {
    let quieto = true;
    for (const k in a.objetivo) {
      const dif = a.objetivo[k] - a.valor[k];
      if (Math.abs(dif) > a.minimo) {
        a.valor[k] += dif * MOTION.seguimiento;
        quieto = false;
      } else a.valor[k] = a.objetivo[k];
    }
    a.pintar(a.valor);
    if (!quieto) sigue = true;
    else if (a.saliendo) {
      a.terminar();
      activos.delete(el);
    }
  }
  if (sigue) pedir();
}
const pedir = () => {
  if (!cuadro) cuadro = requestAnimationFrame(correr);
};

const TIPOS = {
  tilt: {
    selector: '[data-tilt]',
    entrar(el) {
      const ef = efecto('tilt');
      if (!ef.activo) return null;
      const mitad = el.dataset.tilt === 'calco' ? 0.5 : 1;
      el.classList.add('tilt-on');
      return {
        minimo: 0.02,
        objetivo: { rx: 0, ry: 0 },
        valor: { rx: 0, ry: 0 },
        mover(a, nx, ny) {
          const i = inclinacion(nx, ny, { ...ef, intensidad: Math.min(1, ef.intensidad) * mitad });
          a.objetivo = i;
          el.style.setProperty('--mx', `${((nx + 1) * 50).toFixed(1)}%`);
          el.style.setProperty('--my', `${((ny + 1) * 50).toFixed(1)}%`);
        },
        irse(a) {
          a.objetivo = { rx: 0, ry: 0 };
        },
        pintar(v) {
          el.style.setProperty('--rx', `${v.rx.toFixed(2)}deg`);
          el.style.setProperty('--ry', `${v.ry.toFixed(2)}deg`);
        },
        terminar() {
          el.classList.remove('tilt-on');
          for (const p of ['--rx', '--ry', '--mx', '--my']) el.style.removeProperty(p);
        }
      };
    }
  },
  magnetico: {
    selector: '[data-magnetico]',
    entrar(el) {
      const ef = efecto('magnetico');
      const cara = el.querySelector('.magnetico__cara');
      if (!ef.activo || !cara) return null;
      return {
        minimo: 0.05,
        objetivo: { x: 0, y: 0 },
        valor: { x: 0, y: 0 },
        mover(a, nx, ny) {
          a.objetivo = atraccion(nx, ny, ef);
        },
        irse(a) {
          a.objetivo = { x: 0, y: 0 };
        },
        pintar(v) {
          cara.style.translate = `${v.x.toFixed(2)}px ${v.y.toFixed(2)}px`;
        },
        terminar() {
          cara.style.translate = '';
        }
      };
    }
  },
  peel: {
    selector: '[data-peel]',
    entrar(el) {
      const ef = efecto('peel');
      const img = el.querySelector('img');
      if (!ef.activo || !img?.complete || !img.naturalWidth) return null;
      const p = crearPelado(el, img);
      if (!p) return null;
      return {
        minimo: 0.002,
        objetivo: { f: ef.borde * ef.intensidad, g: 45 },
        valor: { f: 0, g: 45 },
        mover(a, nx, ny) {
          // Cuanto más cerca de la punta (abajo a la derecha), más se levanta.
          const cerca = Math.max(0, 1 - Math.hypot(1 - nx, 1 - ny) / 1.6);
          a.objetivo = {
            f: Math.min(0.5, (ef.borde + (ef.bordeMax - ef.borde) * cerca) * ef.intensidad),
            g: 45 + (ny - nx) * 9
          };
        },
        irse(a) {
          a.objetivo = { f: 0, g: a.valor.g };
        },
        pintar: (v) => p.fraccion(v.f, v.g),
        terminar: () => p.soltar()
      };
    }
  }
};

export function iniciarPuntero() {
  const debajo = { tilt: null, magnetico: null, peel: null };
  const rects = new Map();
  let x = 0;
  let y = 0;
  let pendiente = 0;

  const cambiar = (tipo, el) => {
    const antes = debajo[tipo];
    if (antes === el) return;
    if (antes) {
      const a = activos.get(claveDe(tipo, antes));
      if (a) {
        a.irse(a);
        a.saliendo = true;
      }
      rects.delete(antes);
    }
    debajo[tipo] = el;
    if (!el) return pedir();
    const clave = claveDe(tipo, el);
    const previo = activos.get(clave);
    if (previo) previo.saliendo = false;
    else {
      rects.set(el, el.getBoundingClientRect()); // antes de inclinarlo
      const nuevo = TIPOS[tipo].entrar(el);
      if (nuevo) activos.set(clave, nuevo);
    }
    pedir();
  };

  // Una misma tarjeta puede tener dos efectos: la clave es (tipo, elemento).
  const claves = { tilt: new WeakMap(), magnetico: new WeakMap(), peel: new WeakMap() };
  function claveDe(tipo, el) {
    if (!claves[tipo].has(el)) claves[tipo].set(el, {});
    return claves[tipo].get(el);
  }

  const seguir = () => {
    pendiente = 0;
    for (const tipo in debajo) {
      const el = debajo[tipo];
      const a = el && activos.get(claveDe(tipo, el));
      if (!a) continue;
      if (!rects.has(el)) rects.set(el, el.getBoundingClientRect());
      const r = rects.get(el);
      a.mover(a, ((x - r.left) / r.width) * 2 - 1, ((y - r.top) / r.height) * 2 - 1);
    }
    pedir();
  };

  document.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse' || !e.target.closest) return;
      for (const tipo in TIPOS) cambiar(tipo, e.target.closest(TIPOS[tipo].selector));
    },
    { passive: true }
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      if (!pendiente && (debajo.tilt || debajo.magnetico || debajo.peel)) pendiente = requestAnimationFrame(seguir);
    },
    { passive: true }
  );
  document.documentElement.addEventListener('pointerleave', () => {
    for (const tipo in debajo) cambiar(tipo, null);
  });
  // Con el scroll cambian los rectángulos: se miden de nuevo recién al mover.
  window.addEventListener('scroll', () => rects.clear(), { passive: true });
}
