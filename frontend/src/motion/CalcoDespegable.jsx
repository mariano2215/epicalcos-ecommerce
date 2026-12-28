import { useEffect, useRef } from 'react';
import { MOTION } from './config.js';
import { ms, useEfecto } from './estado.js';
import { crearPelado } from './pelado.js';

/**
 * Sticker Peel, nivel 2 y 3 (efecto 13): la foto de una calco que se puede
 * despegar de la punta arrastrando, y que se vuelve a pegar sola.
 *
 * Solo la punta captura el dedo (`touch-action: none` en un botón de 56 px): el
 * resto de la foto scrollea como siempre. El mismo botón funciona con teclado o
 * con un toque: se despega y vuelve a pegarse.
 *
 * `completo` = nivel 3, para las demos: se puede despegar casi entera.
 *
 * El contenedor tiene que ser `relative` con alto propio y la imagen
 * `absolute inset-0 object-contain`: es la caja donde se calcula el doblez.
 */
export default function CalcoDespegable({
  src, alt = '', imgClassName = '', imgProps, completo = false, soporte = 'rgba(17,17,17,0.07)', onUso, api
}) {
  const ef = useEfecto('peel');
  const caja = useRef(null);
  const img = useRef(null);
  const boton = useRef(null);
  const usado = useRef(false);

  useEffect(() => {
    const host = caja.current;
    const foto = img.current;
    const mango = boton.current;
    if (!ef.activo || !host || !foto || !mango) return undefined;
    let pelado = null;
    let cuadro = 0;
    let en = null; // dónde está la punta ahora
    let base = null; // dónde descansa
    let arrastre = null;
    let w = 0;
    const max = completo ? 0.94 : ef.parcialMax;

    const poner = (p) => {
      en = p;
      pelado.hacia(p.x, p.y, max);
      mango.style.transform = `translate(${p.x - 28}px, ${p.y - 28}px)`;
    };
    const ir = (a, dur, curva = (t) => 1 - (1 - t) ** 4, luego) => {
      cancelAnimationFrame(cuadro);
      const de = { ...en };
      const t0 = performance.now();
      const paso = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const v = curva(k);
        poner({ x: de.x + (a.x - de.x) * v, y: de.y + (a.y - de.y) * v });
        if (k < 1) cuadro = requestAnimationFrame(paso);
        else luego?.();
      };
      cuadro = requestAnimationFrame(paso);
    };
    const descanso = (fr) => {
      const l = Math.min(host.clientWidth, host.clientHeight) * fr * Math.min(1.4, ef.intensidad) * Math.SQRT2;
      return { x: pelado.punta.x - l, y: pelado.punta.y - l };
    };
    const armar = () => {
      pelado?.soltar();
      pelado = crearPelado(host, foto, { soporte });
      w = host.clientWidth;
      mango.hidden = !pelado;
      if (!pelado) return;
      host.append(mango);
      base = descanso(ef.reposo);
      poner({ x: pelado.punta.x - 0.1, y: pelado.punta.y - 0.1 });
      ir(base, ms(MOTION.duracion.producto, ef));
    };
    // Recién con la foto pintada y en reposo: es el LCP de la ficha.
    const enReposo = window.requestIdleCallback || ((f) => setTimeout(f, 300));
    const cancelar = window.cancelIdleCallback || clearTimeout;
    let espera = 0;
    const alCargar = () => { espera = enReposo(armar, { timeout: 1500 }); };
    if (foto.complete && foto.naturalWidth) alCargar();
    else foto.addEventListener('load', alCargar, { once: true });

    const uso = (como) => {
      if (usado.current) return;
      usado.current = true;
      onUso?.(como);
    };
    const local = (e) => {
      const r = host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const abajo = (e) => {
      if (!pelado || (e.pointerType === 'mouse' && e.button)) return;
      cancelAnimationFrame(cuadro);
      const p = local(e);
      arrastre = { dx: en.x - p.x, dy: en.y - p.y, movio: false };
      mango.setPointerCapture?.(e.pointerId);
      host.dataset.despegando = '';
    };
    const mover = (e) => {
      if (!arrastre) return;
      const p = local(e);
      const q = { x: p.x + arrastre.dx, y: p.y + arrastre.dy };
      if (!arrastre.movio && Math.hypot(q.x - en.x, q.y - en.y) < 4) return;
      arrastre.movio = true;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => poner(q));
    };
    let ignorarClick = false;
    const arriba = () => {
      if (!arrastre) return;
      ignorarClick = arrastre.movio;
      if (arrastre.movio) uso('arrastre');
      arrastre = null;
      delete host.dataset.despegando;
      cancelAnimationFrame(cuadro);
      ir(base, ms(ef.vueltaMs, ef));
    };
    const demo = () => {
      if (!pelado) return;
      const lejos = Math.min(host.clientWidth, host.clientHeight) * (completo ? 0.95 : 0.5);
      ir({ x: pelado.punta.x - lejos, y: pelado.punta.y - lejos * 0.8 }, ms(MOTION.duracion.producto, ef), (t) => t * t * (3 - 2 * t), () =>
        ir(base, ms(ef.vueltaMs, ef))
      );
    };
    const click = () => {
      if (ignorarClick) return void (ignorarClick = false);
      uso('toque');
      demo();
    };
    mango.addEventListener('pointerdown', abajo);
    mango.addEventListener('pointermove', mover);
    mango.addEventListener('pointerup', arriba);
    mango.addEventListener('pointercancel', arriba);
    mango.addEventListener('click', click);
    if (api) api.current = { reproducir: demo };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (pelado && host.clientWidth !== w) armar(); }) : null;
    ro?.observe(host);
    return () => {
      cancelar(espera);
      cancelAnimationFrame(cuadro);
      foto.removeEventListener('load', alCargar);
      mango.removeEventListener('pointerdown', abajo);
      mango.removeEventListener('pointermove', mover);
      mango.removeEventListener('pointerup', arriba);
      mango.removeEventListener('pointercancel', arriba);
      mango.removeEventListener('click', click);
      ro?.disconnect();
      pelado?.soltar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, ef, completo]);

  return (
    <div ref={caja} className="absolute inset-0">
      <img ref={img} src={src} alt={alt} draggable={false} {...imgProps} className={`absolute inset-0 w-full h-full object-contain ${imgClassName}`} />
      {ef.activo && <button ref={boton} type="button" hidden className="despegar" aria-label="Probá despegar la calco" />}
    </div>
  );
}
