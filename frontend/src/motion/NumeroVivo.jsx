import { useEffect, useRef } from 'react';
import { MOTION } from './config.js';
import { efecto, ms } from './estado.js';

/**
 * Un número que entra desde abajo al subir y desde arriba al bajar. No anima al
 * montar: abrir el carrito no es un cambio de cantidad.
 */
export default function NumeroVivo({ valor, className = '', ...resto }) {
  const ref = useRef(null);
  const antes = useRef(valor);
  useEffect(() => {
    if (antes.current === valor) return;
    const sube = Number(valor) > Number(antes.current);
    antes.current = valor;
    const ef = efecto('carrito');
    if (!ef.activo) return;
    ref.current?.animate?.(
      [
        { transform: `translateY(${sube ? 45 : -45}%) scale(${sube ? 1.15 : 0.95})`, opacity: 0.2 },
        { transform: 'none', opacity: 1 }
      ],
      { duration: ms(MOTION.duracion.boton, ef), easing: MOTION.curva.suave }
    );
  }, [valor]);
  return (
    <span ref={ref} className={`inline-block ${className}`} {...resto}>
      {valor}
    </span>
  );
}
