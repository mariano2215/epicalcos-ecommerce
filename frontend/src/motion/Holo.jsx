import { useEffect, useRef } from 'react';
import { MOTION } from './config.js';
import { useEfecto } from './estado.js';
import './escenas.css';

/**
 * El tornasolado del vinilo holográfico (efecto 06), con `src` de máscara.
 *
 * El color sigue al dedo o al cursor sobre `zona` (el elemento que se pasa por
 * ref). Sin nadie moviéndolo da una sola pasada al aparecer y se queda quieto:
 * un brillo en loop distrae y gasta batería.
 *
 * ⚠️ Solo donde se vende ese material: el configurador y su simulador.
 */
export default function Holo({ src, zona }) {
  const ef = useEfecto('holo');
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const area = zona?.current;
    if (!el || !area || !ef.activo) return undefined;
    let cuadro = 0;
    let en = { x: 0, y: 30 };
    let a = { x: 100, y: 60 };
    const paso = () => {
      en = { x: en.x + (a.x - en.x) * MOTION.seguimiento * 0.7, y: en.y + (a.y - en.y) * MOTION.seguimiento * 0.7 };
      el.style.setProperty('--hx', `${en.x.toFixed(1)}%`);
      el.style.setProperty('--hy', `${en.y.toFixed(1)}%`);
      cuadro = Math.hypot(a.x - en.x, a.y - en.y) > 0.3 ? requestAnimationFrame(paso) : 0;
    };
    const mover = (e) => {
      const r = area.getBoundingClientRect();
      a = { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
      if (!cuadro) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    area.addEventListener('pointermove', mover, { passive: true });
    return () => {
      cancelAnimationFrame(cuadro);
      area.removeEventListener('pointermove', mover);
    };
  }, [ef, zona]);
  return (
    <span ref={ref} className="holo" aria-hidden="true"
      style={{ '--holo-mascara': `url("${src}")`, '--holo-fuerza': Math.min(1, ef.fuerza * (ef.intensidad || 1)) }}>
      <i className="holo__color" />
      <i className="holo__luz" />
    </span>
  );
}
