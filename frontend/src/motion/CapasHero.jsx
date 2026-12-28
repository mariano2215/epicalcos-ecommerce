import { useEffect, useState } from 'react';
import { CALCOS_DEMO } from './calcos.js';

/**
 * Calcos a los costados del hero, en tres profundidades (Parallax, efecto 10).
 *
 * Solo en pantallas de 1280 px o más, donde hay aire de verdad: más chico se
 * meterían atrás del título o de las tarjetas. Se montan DESPUÉS de que la
 * página cargó, así el LCP sigue siendo el H1 y nadie las espera.
 */
const CAPAS = [
  { i: 0, pos: { left: '3.5%', top: '16%' }, ancho: 150, giro: -8, factor: 0.16 },
  { i: 2, pos: { left: '9%', top: '64%' }, ancho: 104, giro: 9, factor: 0.07 },
  { i: 1, pos: { right: '4%', top: '12%' }, ancho: 132, giro: 10, factor: 0.12 },
  { i: 4, pos: { right: '8.5%', top: '60%' }, ancho: 120, giro: -7, factor: 0.2 }
];

export default function CapasHero() {
  const [lista, setLista] = useState(false);
  useEffect(() => {
    if (!window.matchMedia?.('(min-width: 1280px)').matches) return undefined;
    let t;
    const poner = () => { t = setTimeout(() => setLista(true), 250); };
    if (document.readyState === 'complete') poner();
    else window.addEventListener('load', poner, { once: true });
    return () => { clearTimeout(t); window.removeEventListener('load', poner); };
  }, []);
  if (!lista) return null;
  return (
    <div className="hidden xl:block absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {CAPAS.map((c) => (
        <span key={c.i} data-parallax={c.factor} className="absolute" style={{ ...c.pos, width: c.ancho }}>
          <img src={CALCOS_DEMO[c.i]} alt="" width={c.ancho} height={c.ancho} decoding="async" className="capa-hero" style={{ rotate: `${c.giro}deg` }} />
        </span>
      ))}
    </div>
  );
}
