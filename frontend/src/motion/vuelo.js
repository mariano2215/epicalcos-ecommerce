/**
 * Add to Cart (efecto 04) y la bandeja del armador (efecto 07): una copia de la
 * calco viaja en curva hasta donde va a quedar.
 *
 * ⚠️ SIEMPRE se llama DESPUÉS de agregar, nunca antes ni esperando que termine.
 * El alta, los eventos y el precio no saben que esto existe: si falla, si el
 * navegador no lo soporta o si la persona navega en el medio, la calco ya está
 * en el carrito. Por eso acá todo es `try/catch` y nada devuelve una promesa.
 *
 * El recorrido se mide en el momento (nada de posiciones fijas): al ícono del
 * header, o a la foto de la línea si el carrito lateral se está abriendo.
 */
import { MOTION } from './config.js';
import { efecto, ms } from './estado.js';

let enVuelo = 0;

/** Puntos de una curva cuadrática que se arquea `arco` px hacia arriba. Puro. */
export function curva(desde, hasta, arco, pasos = 10) {
  const cx = (desde.x + hasta.x) / 2;
  const cy = Math.min(desde.y, hasta.y) - arco;
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const t = i / pasos;
    const u = 1 - t;
    return {
      x: u * u * desde.x + 2 * u * t * cx + t * t * hasta.x,
      y: u * u * desde.y + 2 * u * t * cy + t * t * hasta.y
    };
  });
}

const enPantalla = (r) =>
  r && r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;

function copiar(el) {
  if (el.tagName === 'CANVAS') {
    const c = document.createElement('canvas');
    c.width = el.width;
    c.height = el.height;
    c.getContext('2d').drawImage(el, 0, 0);
    return c;
  }
  const i = new Image();
  i.src = el.currentSrc || el.src;
  i.alt = '';
  return i;
}

/** Latido corto del destino. */
export function impulso(el) {
  const ef = efecto('carrito');
  if (!ef.activo || !el?.animate) return;
  el.animate([{ scale: 1 }, { scale: 1 + 0.12 * Math.min(1.5, ef.intensidad), offset: 0.35 }, { scale: 1 }], {
    duration: ms(320, ef),
    easing: MOTION.curva.corta
  });
}

const canasto = () =>
  [...document.querySelectorAll('[data-carrito-destino]')].find((e) => enPantalla(e.getBoundingClientRect()));

/** Dónde aterriza: `{ rect, el }`, o null si no hay destino a la vista. */
function destinoCarrito(linea) {
  const panel = document.querySelector('[data-drawer]');
  if (panel && linea) {
    const fila = panel.querySelector(`[data-linea="${CSS.escape(linea)}"]`);
    const foto = fila?.querySelector('img');
    if (foto) {
      fila.scrollIntoView({ block: 'nearest' });
      const r = foto.getBoundingClientRect();
      // El panel está entrando: se apunta a donde va a quedar, no a donde está.
      const dx = window.innerWidth - panel.offsetWidth - panel.getBoundingClientRect().left;
      return { el: foto, rect: { left: r.left + dx, top: r.top, width: r.width, height: r.height, right: r.right + dx, bottom: r.bottom } };
    }
  }
  const el = canasto();
  return el ? { el, rect: el.getBoundingClientRect() } : null;
}

/**
 * Viaje de `origen` (img o canvas, o algo que lo contenga) a un elemento.
 * `buscarDestino` se evalúa dos cuadros después, con React ya pintado.
 */
function viajar(origen, buscarDestino, { alLlegar } = {}) {
  const ef = efecto('carrito');
  const el = origen?.matches?.('img,canvas') ? origen : origen?.querySelector?.('img,canvas');
  const desde = el?.getBoundingClientRect();
  const puede = ef.activo && el?.animate && enPantalla(desde) && enVuelo < ef.maxVuelos && !document.hidden;
  // La copia se hace YA: al quitar, el original desaparece en el próximo render.
  const copia = puede ? copiar(el) : null;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      try {
        const d = buscarDestino();
        if (!copia) return void (d && alLlegar?.(d.el));
        const lado = Math.min(desde.width, 220);
        const x0 = desde.left + (desde.width - lado) / 2;
        const y0 = desde.top + (desde.height - lado) / 2;
        // Sin destino a la vista, la calco se despega y se desvanece ahí mismo.
        const chico = d ? Math.max(0.12, Math.min(0.6, (Math.min(d.rect.width, d.rect.height) * 0.8) / lado)) : 0.7;
        const fin = d
          ? { x: d.rect.left + d.rect.width / 2 - lado / 2, y: d.rect.top + d.rect.height / 2 - lado / 2 }
          : { x: x0, y: y0 - 70 };
        copia.className = 'calco-vuelo';
        copia.setAttribute('aria-hidden', 'true');
        Object.assign(copia.style, { width: `${lado}px`, height: `${lado}px` });
        document.body.append(copia);
        enVuelo++;
        const pts = curva({ x: x0, y: y0 }, fin, ef.arco * Math.min(1.5, ef.intensidad));
        const n = pts.length - 1;
        const giro = fin.x >= x0 ? 10 : -10;
        const cuadros = pts.map((p, i) => {
          const t = i / n;
          // Despega (crece y se tuerce), viaja y se achica.
          const s = t < 0.2 ? 1 + 0.08 * (t / 0.2) : 1.08 + (chico - 1.08) * ((t - 0.2) / 0.8) ** 1.3;
          return {
            transform: `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) scale(${s.toFixed(3)}) rotate(${(giro * Math.sin(t * Math.PI)).toFixed(1)}deg)`,
            opacity: t > 0.85 ? (d ? 0.55 : 0) : 1
          };
        });
        let listo = false;
        const terminar = () => {
          if (listo) return;
          listo = true;
          enVuelo--;
          copia.remove();
          if (d) alLlegar?.(d.el);
        };
        const dur = ms(ef.ms, ef);
        const a = copia.animate(cuadros, { duration: dur, easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)', fill: 'forwards' });
        a.onfinish = terminar;
        a.oncancel = terminar;
        setTimeout(terminar, dur + 400); // pestaña en segundo plano
      } catch {
        copia?.remove();
      }
    })
  );
}

/** De la tarjeta al carrito. `linea` = id de la línea, por si se abre el lateral. */
export function volarAlCarrito(origen, linea) {
  try {
    viajar(origen, () => destinoCarrito(linea), { alLlegar: impulso });
  } catch {
    /* la calco ya está agregada */
  }
}

/** De un lugar a otro (armador: grilla → bandeja, y al revés al quitar). */
export function volarA(origen, buscarDestino) {
  try {
    viajar(origen, () => {
      const el = buscarDestino();
      const rect = el?.getBoundingClientRect();
      return enPantalla(rect) ? { el, rect } : null;
    }, { alLlegar: impulso });
  } catch {
    /* solo es la animación */
  }
}

/**
 * Celebración: recortes de vinilo que saltan y caen, una sola vez, en menos de
 * un segundo. Blanco y fucsia, sin lluvia de confeti.
 */
export function celebrar(el) {
  try {
    const ef = efecto('progreso');
    const r = el?.getBoundingClientRect?.();
    if (!ef.activo || !enPantalla(r)) return;
    impulso(el);
    const capa = document.createElement('div');
    capa.className = 'papelitos';
    capa.setAttribute('aria-hidden', 'true');
    document.body.append(capa);
    const dur = ms(ef.celebracionMs, ef);
    const n = Math.round(ef.papelitos * Math.min(1.5, ef.intensidad));
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.dataset.f = String(i % 4);
      p.style.left = `${r.left + r.width * ((i + 0.5) / n)}px`;
      p.style.top = `${r.top + r.height / 2}px`;
      capa.append(p);
      const x = (i / (n - 1) - 0.5) * 220;
      const alto = 60 + ((i * 37) % 60);
      const g = (i % 2 ? 1 : -1) * (120 + ((i * 53) % 160));
      p.animate(
        [
          { transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
          { transform: `translate(calc(-50% + ${x * 0.6}px), ${-alto}px) rotate(${g / 2}deg) scale(1)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(.4,0,.8,.6)' },
          { transform: `translate(calc(-50% + ${x}px), ${50}px) rotate(${g}deg) scale(.9)`, opacity: 0 }
        ],
        { duration: dur, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }
      );
    }
    setTimeout(() => capa.remove(), dur + 60);
  } catch {
    /* decorativo */
  }
}
