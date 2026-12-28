import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { dibujarVistaCalco } from '../../lib/vistaCalco.js';
import { VISTAS, ROTULO_VISTA } from '../../config/personalizadosLanding.js';
import { trackPersonalizedPreview } from '../../lib/analytics.js';

/** El simulador (spec 050) solo se baja si alguien abre esa vista. */
const Simulador = lazy(() => import('../../motion/Simulador.jsx'));

/** Imágenes ya decodificadas, por URL: cambiar de corte o de vista no las vuelve a bajar. */
const cache = new Map();
function cargar(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => {
          cache.delete(url);
          reject(new Error('no cargó'));
        };
        img.src = url;
      })
    );
  }
  return cache.get(url);
}

/** Dibuja la vista calco de `url` en un canvas; se redibuja al cambiar el corte. */
function LienzoCalco({ url, corte, transparencia, className = '', lado }) {
  const ref = useRef(null);
  const [falla, setFalla] = useState(false);
  useEffect(() => {
    let vivo = true;
    setFalla(false);
    cargar(url)
      .then((img) => {
        if (!vivo || !ref.current) return;
        const ok = dibujarVistaCalco(ref.current, img, {
          corte,
          transparencia,
          lado,
          dpr: window.devicePixelRatio || 1
        });
        if (!ok) setFalla(true);
      })
      .catch(() => vivo && setFalla(true));
    return () => {
      vivo = false;
    };
  }, [url, corte, transparencia, lado]);
  if (falla) return null;
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/**
 * Vista previa del diseño activo: ORIGINAL | VISTA CALCO | EN TUS COSAS.
 * La calco y el simulador se rotulan "Vista aproximada": son un dibujo hecho en el
 * navegador, no una prueba de producción.
 */
export default function VistaPrevia({ diseno, vista, corte, tamano, material, onVista, onTamano, onMaterial }) {
  const url = diseno?.previewUrl || null;
  const sePuedeDibujar = Boolean(url);
  const actual = sePuedeDibujar ? vista : 'original';

  const elegir = (v) => {
    if (v === vista) return;
    onVista(v);
    trackPersonalizedPreview(v);
  };

  return (
    <div className="card-glass p-3 sm:p-4" data-clarity-mask="true">
      <div role="group" aria-label="Cómo ver tu diseño" className="flex justify-center gap-1 rounded-full bg-white/[0.05] p-1 w-fit mx-auto">
        {VISTAS.map((v) => {
          const deshabilitada = v.id !== 'original' && !sePuedeDibujar;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => elegir(v.id)}
              disabled={deshabilitada}
              aria-pressed={actual === v.id}
              className={`min-h-[44px] px-3 sm:px-4 rounded-full text-xs sm:text-sm font-semibold transition-colors disabled:opacity-30 ${
                actual === v.id ? 'bg-white text-black' : 'text-white/70 hover:text-white'
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>

      {actual === 'termo' ? (
        <Suspense fallback={<div className="mt-3 aspect-square rounded-2xl bg-white/[0.04]" />}>
          <Simulador
            className="mt-3"
            url={url}
            corte={corte}
            transparencia={diseno.transparencia}
            tamano={tamano}
            material={material}
            onTamano={onTamano}
            onMaterial={onMaterial}
            origen="personalizados"
          />
        </Suspense>
      ) : (
      <div className="relative mt-3 aspect-square rounded-2xl overflow-hidden bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.08),rgba(255,255,255,0.02)_70%)] grid place-items-center">
        {actual === 'original' &&
          (url ? (
            <img src={url} alt="Tu diseño, tal como lo subiste" className="max-w-[88%] max-h-[88%] object-contain" />
          ) : (
            <div className="text-center px-6">
              <div className="text-5xl" aria-hidden="true">📄</div>
              <div className="text-sm text-white/70 mt-2 break-all">{diseno?.nombre}</div>
            </div>
          ))}

        {actual === 'calco' && url && (
          <LienzoCalco
            url={url}
            corte={corte}
            transparencia={diseno.transparencia}
            lado={480}
            className="w-[92%] h-[92%]"
          />
        )}

        {actual !== 'original' && (
          <span className="absolute top-2 left-2 badge badge-soft !text-[10px]">{ROTULO_VISTA}</span>
        )}
      </div>
      )}
    </div>
  );
}
