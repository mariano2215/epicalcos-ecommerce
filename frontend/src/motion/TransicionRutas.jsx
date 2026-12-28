import { useEffect, useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { SIN_TRANSICION } from './config.js';
import { efecto } from './estado.js';

/**
 * Page Transitions (efecto 11) con la View Transitions API.
 *
 * La URL, el historial y el carrito cambian en el mismo instante de siempre; lo
 * único que se demora —y nunca más que `esperaMaxMs`— es el CONTENIDO, mientras
 * baja el código de la página nueva. Así se ve el cambio y no un "Cargando…".
 *
 * Sin transición:
 *  - "atrás" y "adelante": el navegador restaura el scroll en ese momento y
 *    necesita la página puesta;
 *  - filtros y `?n=`: la ruta es la misma;
 *  - checkout y pago: ahí nada se interpone;
 *  - navegador sin la API o movimiento reducido.
 *
 * ⚠️ El scroll arriba es explícito. Antes lo hacía de rebote el "Cargando…", que
 * acortaba la página: sin ese cartel, entrar a una ficha desde el fondo de una
 * grilla te dejaba en el fondo de la ficha.
 */
const protegida = (p) => SIN_TRANSICION.some((s) => p.startsWith(s));

export function debeAnimar(de, a, tipo) {
  return tipo === 'PUSH' && de !== a && !protegida(de) && !protegida(a);
}

// El último link tocado: si lleva a una ficha, su foto viaja hasta la ficha.
let tocado = null;
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { tocado = e.target.closest?.('a[href]') || null; }, true);
}
const fotoTocada = (pathname) => {
  if (!/^\/producto\//.test(pathname) || !tocado?.isConnected) return null;
  if (new URL(tocado.href, location.href).pathname !== pathname) return null;
  const img = (tocado.querySelector('img') || tocado.closest('article')?.querySelector('img')) ?? null;
  const r = img?.getBoundingClientRect();
  return r && r.width && r.bottom > 0 && r.top < innerHeight ? img : null;
};

const pausa = (t) => new Promise((ok) => setTimeout(ok, t));

export default function TransicionRutas({ precargar, children }) {
  const location = useLocation();
  const tipo = useNavigationType();
  const [mostrada, setMostrada] = useState(location);
  const anima =
    location !== mostrada &&
    typeof document.startViewTransition === 'function' &&
    !document.hidden &&
    efecto('pagina').activo &&
    debeAnimar(mostrada.pathname, location.pathname, tipo);

  // Sin animar: se muestra ya. En layout effect para que el scroll quede arriba
  // antes de pintar.
  useLayoutEffect(() => {
    if (anima || location === mostrada) return;
    if (tipo === 'PUSH' && location.pathname !== mostrada.pathname && !location.hash) window.scrollTo(0, 0);
    setMostrada(location);
  }, [anima, location, mostrada, tipo]);

  useEffect(() => {
    if (!anima) return undefined;
    let vigente = true;
    const html = document.documentElement;
    const cambiar = () => flushSync(() => setMostrada(location));
    Promise.race([Promise.resolve(precargar?.(location.pathname)).catch(() => {}), pausa(efecto('pagina').esperaMaxMs)]).then(() => {
      if (!vigente) return;
      vigente = false;
      const foto = fotoTocada(location.pathname);
      if (foto) foto.style.viewTransitionName = 'calco';
      html.dataset.vt = '';
      let destino = null;
      const limpiar = () => {
        delete html.dataset.vt;
        if (destino) destino.style.viewTransitionName = '';
      };
      try {
        const vt = document.startViewTransition(async () => {
          cambiar();
          if (foto) foto.style.viewTransitionName = '';
          if (!location.hash) window.scrollTo(0, 0);
          destino = foto && document.querySelector('[data-vt-calco]');
          if (!destino) return;
          destino.style.viewTransitionName = 'calco';
          if (!destino.complete) await Promise.race([destino.decode().catch(() => {}), pausa(120)]);
        });
        vt.ready.catch(() => {});
        vt.updateCallbackDone.catch(() => {});
        vt.finished.then(limpiar, limpiar);
      } catch {
        limpiar();
        setMostrada(location);
      }
    });
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, anima]);

  return children(anima ? mostrada : location);
}
