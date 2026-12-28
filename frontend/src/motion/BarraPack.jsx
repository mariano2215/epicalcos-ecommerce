import { useEffect, useState } from 'react';
import NumeroVivo from './NumeroVivo.jsx';

/**
 * El armador en un celular: la grilla tiene 60 diseños y el resumen queda al
 * final de la página, así que tocar una calco no devolvía nada. Esta barra
 * muestra el avance mientras se elige y se va cuando el resumen está a la vista.
 */
export default function BarraPack({ total, meta, resumen, listo, onConfirmar, falta }) {
  const [aLaVista, setALaVista] = useState(false);
  useEffect(() => {
    const el = resumen.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [resumen]);

  if (!total || aLaVista) return null;
  const pct = Math.min(100, Math.round((total / (meta || total)) * 100));
  return (
    <div data-pack-barra className="barra-pack lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-bg-deep/95 pb-[env(safe-area-inset-bottom)]">
      <div className="h-1 bg-white/10" aria-hidden>
        <div className="barra-progreso h-full" style={{ width: `${pct}%`, background: listo ? '#34d399' : 'linear-gradient(90deg,#FF1B8D,#FF5A1F)' }} />
      </div>
      <div className="container-app py-2.5 flex items-center justify-between gap-3">
        <p className="text-sm text-white/70">
          <NumeroVivo valor={total} className="font-display font-extrabold text-xl text-white tabular-nums" />
          {meta ? ` de ${meta}` : ' calcos'}
        </p>
        {listo ? (
          <button type="button" onClick={onConfirmar} className="btn-primary !py-2 !px-4 text-sm min-h-[44px]">
            Agregar al carrito →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => resumen.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="btn-secondary !py-2 !px-4 text-sm min-h-[44px]"
          >
            {falta}
          </button>
        )}
      </div>
    </div>
  );
}
