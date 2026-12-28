import { useEffect, useRef, useState } from 'react';
import { ESCALERA, ahorroVsInicial, proximoEscalon } from '../config/pricing.js';
import { formatPrice } from '../lib/formato.js';
import { trackPackProgress } from '../lib/analytics.js';
import { useAlCruzar, useListaAnimada } from './hooks.js';
import { celebrar } from './vuelo.js';
import NumeroVivo from './NumeroVivo.jsx';

/** Qué hito acaba de pasar (25, 50 o 75), o 0. Puro. */
export function hitoCruzado(pct, enviados) {
  const hito = [75, 50, 25].find((h) => pct >= h) || 0;
  return hito && hito > Math.max(0, ...enviados) ? hito : 0;
}

/**
 * El avance del pack que se está armando (efecto 07): las calcos que ya
 * entraron, cuántas van, la barra, el ahorro y el pack que sigue.
 *
 * ⚠️ Ningún número propio: el ahorro y el próximo pack salen de `ESCALERA`, la
 * misma tabla que cobra el servidor. `cot` es null en los packs de precio fijo
 * (campañas): ahí no se habla de ahorro ni de próximo pack.
 */
export default function ProgresoArmado({ elegidas, total, meta, min, cot, calcosEnCarrito = 0, packLabel }) {
  const hasta = meta || min || 1;
  const pct = Math.min(100, Math.round((total / hasta) * 100));
  const completo = total >= hasta;
  const cuadro = useRef(null);
  const enviados = useRef([]);
  const [destello, setDestello] = useState(false);
  const ultimas = elegidas.slice(-6);
  const bandeja = useListaAnimada(ultimas.map((s) => s.id));

  useAlCruzar(completo, () => {
    setDestello(true);
    celebrar(cuadro.current);
  });
  useEffect(() => {
    if (!completo) setDestello(false);
    const hito = completo ? 0 : hitoCruzado(pct, enviados.current);
    if (!hito) return;
    enviados.current.push(hito);
    trackPackProgress({ packSize: packLabel, progress: hito });
  }, [pct, completo, packLabel]);

  const ahorro = cot ? ahorroVsInicial(cot.unitario) : 0;
  const sigue = cot ? proximoEscalon(calcosEnCarrito + Math.max(total, hasta)) : null;

  return (
    <div ref={cuadro} data-pack-bandeja>
      <div ref={bandeja} className="bandeja relative" aria-hidden>
        {ultimas.map((s) => (
          <img key={s.id} data-linea={s.id} src={s.image} alt="" width={52} height={52} decoding="async" />
        ))}
        {!ultimas.length && <span className="!w-auto !h-auto !ml-0 !rotate-0 text-sm text-white/40">Acá van tus calcos</span>}
      </div>

      <div className="mt-2 flex items-baseline gap-2">
        <NumeroVivo valor={total} className="text-3xl font-display font-extrabold tabular-nums" />
        <span className="text-sm text-white/60">{meta ? `de ${meta} calcos` : `calcos (mín. ${min})`}</span>
      </div>

      <div
        className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Avance del pack"
      >
        <div
          className="barra-progreso h-full rounded-full"
          data-completa={destello ? '' : undefined}
          style={{ width: `${pct}%`, background: completo ? '#34d399' : 'linear-gradient(90deg,#FF1B8D,#FF5A1F)' }}
        />
      </div>

      <p className="mt-2 text-sm" role="status">
        {completo ? (
          <span className="font-semibold text-emerald-400">¡Pack completo!</span>
        ) : (
          <span className="text-white/75">
            {hasta - total === 1 ? 'Te falta' : 'Te faltan'} <strong className="text-white">{hasta - total}</strong>
          </span>
        )}
        {ahorro > 0 && <span className="text-white/75"> · Ahorrás {ahorro}% por calco</span>}
      </p>
      {sigue && ESCALERA.indexOf(sigue.escalon) > 0 && (
        <p className="mt-1 text-xs text-white/50">
          Próximo: {sigue.escalon.nombre}, {formatPrice(sigue.escalon.unitario)} c/u
        </p>
      )}
    </div>
  );
}
