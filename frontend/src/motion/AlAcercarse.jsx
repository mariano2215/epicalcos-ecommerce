import { Suspense, useEffect, useRef, useState } from 'react';

/**
 * Monta una sección pesada cuando está por entrar en pantalla, con el alto ya
 * reservado para que nada salte. `alto` = [celular, desktop] tiene que ser el alto REAL
 * de la sección: si es menos, un link a algo de más abajo (`/#faq`) se queda corto. Así las escenas no le cuestan nada al LCP ni a
 * quien no baja hasta ahí.
 */
export default function AlAcercarse({ alto, children, className = 'reserva' }) {
  const ref = useRef(null);
  const [cerca, setCerca] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (cerca || !ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setCerca(true), { rootMargin: '700px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [cerca]);
  const medida = alto && { '--rm': `${alto[0]}px`, '--rd': `${alto[1]}px` };
  const hueco = <div className={className} style={medida} />;
  if (!cerca) return <div ref={ref} className={className} style={medida} />;
  return <Suspense fallback={hueco}>{children}</Suspense>;
}
