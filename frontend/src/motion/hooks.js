import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOTION } from './config.js';
import { efecto, ms, nivel } from './estado.js';

/**
 * Deja montado algo mientras se va. `montado` manda si se renderiza; `saliendo`
 * pone la clase de salida. Con movimiento reducido se desmonta en el acto.
 */
export function useMontaje(abierto, duracion = MOTION.duracion.hover) {
  const [montado, setMontado] = useState(abierto);
  if (abierto && !montado) setMontado(true);
  useEffect(() => {
    if (abierto || !montado) return undefined;
    if (nivel() === 'reducido' || !MOTION.activo) {
      setMontado(false);
      return undefined;
    }
    const t = setTimeout(() => setMontado(false), ms(duracion));
    return () => clearTimeout(t);
  }, [abierto, montado, duracion]);
  return { montado: abierto || montado, saliendo: !abierto && montado };
}

/**
 * Lista que se acomoda sola (carrito, bandeja): lo nuevo entra, lo que queda se
 * desliza a su lugar y lo quitado se despega hacia un costado.
 *
 * Los hijos llevan `data-linea="<id>"` y el contenedor, `position: relative`.
 * La lista real la maneja React: lo que se ve irse es una copia, así que quitar
 * una línea la saca del carrito en el mismo toque.
 */
export function useListaAnimada(ids) {
  const ref = useRef(null);
  const antes = useRef(null);
  const clave = ids.join('|');
  useLayoutEffect(() => {
    const cont = ref.current;
    if (!cont) {
      antes.current = null;
      return;
    }
    const ahora = new Map();
    for (const el of cont.children) {
      if (el.dataset.linea) ahora.set(el.dataset.linea, { el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth });
    }
    const previo = antes.current;
    antes.current = ahora;
    const ef = efecto('carrito');
    if (!previo || !ef.activo || !cont.animate) return;
    const opciones = { duration: ms(MOTION.duracion.hover + 80, ef), easing: MOTION.curva.suave };
    for (const [id, a] of ahora) {
      const p = previo.get(id);
      if (!p) a.el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], opciones);
      else if (p.y !== a.y) a.el.animate([{ transform: `translateY(${p.y - a.y}px)` }, { transform: 'none' }], opciones);
    }
    for (const [id, p] of previo) {
      if (ahora.has(id)) continue;
      const fantasma = p.el.cloneNode(true);
      delete fantasma.dataset.linea;
      fantasma.setAttribute('aria-hidden', 'true');
      fantasma.inert = true;
      Object.assign(fantasma.style, { position: 'absolute', left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, margin: 0, pointerEvents: 'none' });
      cont.append(fantasma);
      const a = fantasma.animate(
        [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(28px) rotate(2.5deg) scale(.96)' }],
        { ...opciones, fill: 'forwards' }
      );
      a.onfinish = () => fantasma.remove();
      setTimeout(() => fantasma.remove(), opciones.duration + 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return ref;
}

/** Corre `f` cuando `valor` pasa de falso a verdadero CON la pantalla ya montada. */
export function useAlCruzar(valor, f) {
  const antes = useRef(valor);
  useEffect(() => {
    if (valor && !antes.current) f();
    antes.current = valor;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
}

/** `true` mientras el elemento está en pantalla Y la pestaña a la vista. */
export function useVisible(ref, { margen = '0px', umbral = 0.2 } = {}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    let dentro = false;
    const revisar = () => setVisible(dentro && !document.hidden);
    const io = new IntersectionObserver(
      ([e]) => {
        dentro = e.isIntersecting;
        revisar();
      },
      { rootMargin: margen, threshold: umbral }
    );
    io.observe(el);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [ref, margen, umbral]);
  return visible;
}
