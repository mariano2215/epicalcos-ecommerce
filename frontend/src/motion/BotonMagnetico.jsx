import { Link } from 'react-router-dom';

/**
 * CTA destacado que se acerca al cursor (efecto 12).
 *
 * Son dos capas: la de afuera es el link o botón REAL y no se mueve nunca, así
 * el área de clic es estable; la de adentro es la cara, la única que `puntero.js`
 * desplaza. En táctil no hay imán: la cara se hunde al apretar (motion.css).
 *
 * ⛔ Nunca en pagar, finalizar la compra, eliminar, formularios ni medios de
 * pago: ahí un botón que se mueve es un botón menos confiable.
 */
export default function BotonMagnetico({ to, children, className = 'btn-primary', externa = '', ...resto }) {
  const Tag = to ? Link : 'button';
  return (
    <Tag {...(to ? { to } : { type: 'button' })} data-magnetico className={`magnetico ${externa}`} {...resto}>
      <span className={`magnetico__cara ${className}`}>{children}</span>
    </Tag>
  );
}
