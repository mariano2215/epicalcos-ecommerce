import { Suspense, useEffect, useRef, useState } from 'react';

/**
 * Monta una sección pesada cuando está por entrar en pantalla, con el alto ya
 * reservado para que nada salte. Así las escenas no le cuestan nada al LCP ni a
 * quien no baja hasta ahí.
 */
export default function AlAcercarse({ alto, children, className = '' }) {
  const ref = useRef(null);
  const [cerca, setCerca] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (cerca || !ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setCerca(true), { rootMargin: '700px 0px' });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [cerca]);
  const hueco = <div className={className} style={{ minHeight: alto }} />;
  if (!cerca) return <div ref={ref} className={className} style={{ minHeight: alto }} />;
  return <Suspense fallback={hueco}>{children}</Suspense>;
}
