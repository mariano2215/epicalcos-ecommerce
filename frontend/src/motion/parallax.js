/**
 * Parallax por capas (efecto 10): UN escucha de scroll y solo se mueve lo que
 * está en pantalla.
 *
 *   data-parallax="0.12"   0.12 px por cada px que el centro del elemento está
 *                          lejos del centro de la pantalla (negativo = al revés)
 *
 * Usa la propiedad `translate`, que no pisa el `transform` de una entrada ni de
 * un hover. En celular el recorrido se reduce (`factorMobile`).
 */
import { efecto, suscribir } from './estado.js';

/** Cuánto se corre una capa. Puro. */
export function corrimiento(centro, alto, factor, { maxPx, factorMobile, intensidad = 1 }, mobile) {
  const v = (centro - alto / 2) * factor * intensidad * (mobile ? factorMobile : 1);
  return Math.max(-maxPx, Math.min(maxPx, v));
}

export function iniciarParallax() {
  if (typeof IntersectionObserver === 'undefined') return;
  const visibles = new Set();
  const conocidos = new Set();
  let cuadro = 0;

  const pintar = () => {
    cuadro = 0;
    const ef = efecto('parallax');
    const alto = window.innerHeight;
    const mobile = window.innerWidth < 768;
    // Primero todas las lecturas y después todas las escrituras.
    const cambios = [];
    for (const el of visibles) {
      if (!ef.activo) {
        cambios.push([el, '']);
        continue;
      }
      const r = el.getBoundingClientRect();
      const puesto = parseFloat(el.dataset.parallaxPx || '0');
      const px = corrimiento(r.top + r.height / 2 - puesto, alto, parseFloat(el.dataset.parallax) || 0, ef, mobile);
      cambios.push([el, `0 ${px.toFixed(1)}px`, px]);
    }
    for (const [el, v, px = 0] of cambios) {
      el.style.translate = v;
      el.dataset.parallaxPx = px.toFixed(1);
    }
  };
  const pedir = () => {
    if (!cuadro && visibles.size) cuadro = requestAnimationFrame(pintar);
  };

  const io = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        if (e.isIntersecting) visibles.add(e.target);
        else visibles.delete(e.target);
      }
      pedir();
    },
    { rootMargin: '15% 0px' }
  );

  // Las secciones montan y desmontan con la navegación: se buscan las capas
  // cuando cambia el árbol, a lo sumo una vez por cuadro.
  let buscando = 0;
  const buscar = () => {
    buscando = 0;
    for (const el of conocidos) {
      if (!el.isConnected) {
        io.unobserve(el);
        visibles.delete(el);
        conocidos.delete(el);
      }
    }
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      if (conocidos.has(el)) return;
      conocidos.add(el);
      io.observe(el);
    });
  };
  new MutationObserver(() => {
    if (!buscando) buscando = requestAnimationFrame(buscar);
  }).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });

  buscar();
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir, { passive: true });
  suscribir(pedir);
}
