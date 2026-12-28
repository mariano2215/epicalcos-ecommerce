import { useEffect, useRef, useState } from 'react';
import { useEfecto } from './estado.js';
import { useVisible } from './hooks.js';
import { CALCOS_DEMO } from './calcos.js';
import Escena from './Escena.jsx';
import BotonMagnetico from './BotonMagnetico.jsx';

/**
 * Scroll-Driven (efecto 03): seis momentos de la misma calco, atados al scroll.
 *
 * NO toca el scroll: la sección es más alta que la pantalla y lo de adentro
 * queda `sticky`. Se va y se vuelve a la velocidad de cada uno.
 *
 * Con movimiento reducido o en equipos limitados no hay recorrido: la
 * composición final y las frases como lista, en el alto normal de una sección.
 */
export const MOMENTOS = [
  { frase: 'Todo empieza con una idea.', etapa: 1, objeto: 'notebook' },
  { frase: 'La convertimos en calco.', etapa: 2, objeto: 'notebook' },
  { frase: 'Calidad premium.', etapa: 3, objeto: 'notebook' },
  { frase: 'Lista para pegar.', etapa: 4, objeto: 'notebook' },
  { frase: 'Hacela tuya.', etapa: 4, objeto: 'termo', extras: true },
  { frase: 'Creá tus calcos.', etapa: 4, objeto: 'valija', extras: true }
];

/** En qué momento está un avance de 0 a 1. Puro. */
export const momentoDe = (p, n = MOMENTOS.length) => Math.max(0, Math.min(n - 1, Math.round(p * (n - 1))));

export default function HistoriaScroll({ calco = CALCOS_DEMO[0], calcos = CALCOS_DEMO, to = '/personalizados', onCta }) {
  const ef = useEfecto('scroll');
  const pista = useRef(null);
  const barra = useRef(null);
  const visible = useVisible(pista, { umbral: 0 });
  const [m, setM] = useState(0);

  useEffect(() => {
    if (!ef.activo || !visible) return undefined;
    let cuadro = 0;
    const medir = () => {
      cuadro = 0;
      const r = pista.current?.getBoundingClientRect();
      if (!r) return;
      const p = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - window.innerHeight)));
      if (barra.current) barra.current.style.transform = `scaleX(${p.toFixed(3)})`;
      setM(momentoDe(p));
    };
    const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(medir); };
    medir();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir, { passive: true });
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('scroll', pedir);
      window.removeEventListener('resize', pedir);
    };
  }, [ef, visible]);

  const cta = <BotonMagnetico to={to} onClick={onCta} className="btn-primary min-h-[48px]">Creá tus calcos</BotonMagnetico>;

  if (!ef.activo) {
    return (
      <section className="seccion">
        <div className="container-app grid gap-8 md:grid-cols-2 md:items-center">
          <Escena objeto="notebook" calco={calco} calcos={calcos} extras className="max-w-[420px] mx-auto" />
          <div>
            <ol className="space-y-2 font-display font-extrabold text-xl md:text-2xl">
              {MOMENTOS.map((x) => <li key={x.frase}>{x.frase}</li>)}
            </ol>
            <div className="mt-6">{cta}</div>
          </div>
        </div>
      </section>
    );
  }

  const actual = MOMENTOS[m];
  const final = m === MOMENTOS.length - 1;
  return (
    <section ref={pista} className="historia" style={{ '--alto-d': `${ef.altoDesktop}vh`, '--alto-m': `${ef.altoMobile}svh` }}>
      <div className="historia__fija">
        <div className="container-app h-full flex flex-col items-center justify-center gap-4 md:gap-6">
          <div className="historia__escena">
            <Escena objeto={actual.objeto} calco={calco} calcos={calcos} etapa={actual.etapa} extras={!!actual.extras} />
          </div>
          <ol className="historia__frases font-display font-black text-3xl md:text-5xl">
            {MOMENTOS.map((x, i) => (
              <li key={x.frase} data-estado={i === m ? 'actual' : i < m ? 'paso' : 'falta'}>{x.frase}</li>
            ))}
          </ol>
          <div className="historia__cta" data-visible={final ? '' : undefined}>{cta}</div>
          <div className="w-40 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
            <div ref={barra} className="h-full bg-brand-fuchsia origin-left" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      </div>
    </section>
  );
}
