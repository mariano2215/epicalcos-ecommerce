import { useEffect, useRef, useState } from 'react';
import { ms, useEfecto } from './estado.js';
import { useVisible } from './hooks.js';
import { OBJETOS } from './objetos.jsx';
import Escena from './Escena.jsx';
import Kinetic from './Kinetic.jsx';

/**
 * El bloque que junta tres efectos en UNA idea: la calco nace (Product Reveal,
 * 02), pasa de un objeto a otro (Product Morphing, 08) y el título la acompaña
 * (Kinetic Typography, 09). La calco es la misma de punta a punta.
 *
 * Corre solo cuando se ve, da `vueltas` y para. Se puede pausar, y tocar un
 * objeto lo elige y corta el paseo. Con movimiento reducido se ve el primer
 * objeto con la calco puesta y los botones funcionan igual.
 *
 * `escenas` = [{ objeto, palabra }]. `cta` va siempre a la vista, desde el
 * primer cuadro: la animación no puede ser la espera para comprar.
 */
export default function Vitrina({
  id, fijo, frase, bajada, escenas, calco, calcos = [], cta, comparar = null, revelar = true, as = 'h2', arranque = 0, control
}) {
  const reveal = useEfecto('reveal');
  const morph = useEfecto('morph');
  const caja = useRef(null);
  const visible = useVisible(caja, { umbral: 0.35 });
  const nace = revelar && reveal.activo;
  const [etapa, setEtapa] = useState(nace ? 0 : 4);
  const [i, setI] = useState(arranque);
  const [pasos, setPasos] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [liso, setLiso] = useState(false);
  const termino = pasos >= morph.vueltas * escenas.length;
  const corre = visible && !pausa && !liso;

  // Se pidió menos movimiento con la página abierta: directo al final.
  useEffect(() => { if (!nace) setEtapa(4); }, [nace]);
  useEffect(() => {
    if (!corre || etapa >= 4) return undefined;
    const t = setTimeout(() => setEtapa((e) => e + 1), ms(etapa === 0 ? 450 : reveal.etapaMs * 1.25, reveal));
    return () => clearTimeout(t);
  }, [corre, etapa, reveal]);
  useEffect(() => {
    if (!corre || etapa < 4 || !morph.activo || termino || escenas.length < 2) return undefined;
    const t = setTimeout(() => {
      setI((x) => (x + 1) % escenas.length);
      setPasos((x) => x + 1);
    }, ms(morph.pausaMs, morph));
    return () => clearTimeout(t);
  }, [corre, etapa, i, morph, termino, escenas.length]);

  const elegir = (n) => {
    setEtapa(4);
    setI(n);
    setPausa(true);
  };
  const reproducir = () => {
    setLiso(false);
    setPausa(false);
    setPasos(0);
    setI(arranque);
    setEtapa(nace ? 0 : 4);
  };
  if (control) control.current = { reproducir };
  const quieto = pausa || termino;

  return (
    <div ref={caja} className="grid gap-6 lg:grid-cols-2 lg:gap-12 lg:items-center">
      <div className="order-2 lg:order-1 text-center lg:text-left">
        <Kinetic id={id} as={as} fijo={fijo} frase={frase} palabras={escenas.map((e) => e.palabra)} indice={i}
          className="font-display font-black text-[clamp(1.75rem,9vw,2.1rem)] sm:text-5xl lg:text-[2.7rem] xl:text-[3.3rem] leading-[1.05]" />
        <p className="text-white/70 mt-4 text-base md:text-lg max-w-md mx-auto lg:mx-0">{bajada}</p>
        <div className="mt-6 flex justify-center lg:justify-start">{cta}</div>
      </div>
      <div className="order-1 lg:order-2 min-w-0">
        <div className="relative max-w-[460px] mx-auto">
          <Escena objeto={escenas[i].objeto} calco={calco} calcos={calcos} etapa={liso ? 0 : etapa} extras={etapa >= 4 && !liso} />
          {(morph.activo || nace) && (
            <button type="button" onClick={() => (quieto ? (termino ? reproducir() : setPausa(false)) : setPausa(true))}
              className="absolute right-0 bottom-0 w-11 h-11 grid place-items-center rounded-full bg-black/60 border border-white/20 text-white text-sm"
              aria-label={quieto ? 'Reproducir la animación' : 'Pausar la animación'}>
              <span aria-hidden="true">{quieto ? '▶' : '❚❚'}</span>
            </button>
          )}
        </div>
        <div role="group" aria-label="Dónde verla" className="mt-3 flex flex-wrap justify-center gap-1.5">
          {escenas.map((e, n) => (
            <button key={e.objeto} type="button" aria-pressed={n === i} onClick={() => elegir(n)}
              className={`min-h-[44px] px-3.5 rounded-full border text-sm font-semibold transition-colors ${
                n === i ? 'bg-white text-black border-white' : 'border-white/15 text-white/75 hover:text-white hover:border-white/40'
              }`}>
              {OBJETOS[e.objeto].nombre}
            </button>
          ))}
          {comparar && (
            <button type="button" aria-pressed={liso} onClick={() => { setEtapa(4); setLiso((x) => !x); }}
              className="min-h-[44px] px-3.5 text-sm text-white/75 underline decoration-white/30 underline-offset-4 hover:text-white">
              {liso ? comparar.con : comparar.sin}
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-white/45">Simulación aproximada</p>
      </div>
    </div>
  );
}
