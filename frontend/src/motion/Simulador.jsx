import { useEffect, useRef, useState } from 'react';
import { MATERIALES, MATERIAL_HOLOGRAFICO_ID, MATERIAL_POR_DEFECTO, RECARGO_HOLOGRAFICO, TAMANOS, getMaterial } from '../config/personalizados.js';
import { formatPrice } from '../lib/formato.js';
import { trackProductPreview, trackMaterialPreview, trackProductSizeChange } from '../lib/analytics.js';
import { useEfecto } from './estado.js';
import { OBJETOS, SUPERFICIES, DibujoObjeto, acotar, angostar, encuadre, ubicar } from './objetos.jsx';
import { useCalcoDibujada } from './useCalcoDibujada.js';
import { useContorno } from './Escena.jsx';
import Holo from './Holo.jsx';
import './escenas.css';

const chip = (activo) =>
  `shrink-0 min-h-[44px] px-3.5 rounded-full border text-sm font-semibold transition-colors ${
    activo ? 'bg-white text-black border-white' : 'border-white/15 text-white/75 hover:text-white hover:border-white/40'
  }`;

/** Cuánto acerca "Acercar". */
const ZOOM = 2.1;

/**
 * Interactive Product Preview (efecto 01): el diseño puesto en cosas de verdad,
 * a escala. Se mueve con el dedo, el mouse o las flechas.
 *
 * ⚠️ Es una SIMULACIÓN y lo dice. Trabaja con una copia dibujada en el
 * navegador: no cambia el archivo, el pedido ni lo que recibe el taller.
 *
 * El material se COMPARA sin elegirlo: mirar el tornasolado no puede sumarle un
 * recargo al pedido sin que la persona lo decida. Para eso está el botón
 * "Elegir este material", que aparece solo si hay un configurador (`onMaterial`).
 */
export default function Simulador({
  url, corte, transparencia, lista = false, tamano, material, onTamano, onMaterial, origen,
  superficies = SUPERFICIES, inicial, className = ''
}) {
  const ef = useEfecto('preview');
  const [sup, setSup] = useState(inicial || superficies[0]);
  const [tamLocal, setTamLocal] = useState('6cm');
  const [mat, setMat] = useState(material || MATERIAL_POR_DEFECTO);
  const [verCorte, setVerCorte] = useState(false);
  const [cerca, setCerca] = useState(false);
  const [moviendo, setMoviendo] = useState(null); // dónde empezó el arrastre
  const [pos, setPos] = useState(() => OBJETOS[sup].centro);
  const escena = useRef(null);
  const arrastre = useRef(null);
  const movidas = useRef(new Set());
  const { src, falla } = useCalcoDibujada({ url, corte, transparencia, lista });
  const contorno = useContorno(verCorte ? src : null);

  // El configurador cambió el material: el simulador lo sigue.
  useEffect(() => { if (material) setMat(material); }, [material]);

  const o = OBJETOS[sup];
  const tam = TAMANOS.find((t) => t.id === (tamano || tamLocal)) || TAMANOS[TAMANOS.length - 1];
  // La imagen trae 6 % de aire por lado (ver dibujarVistaCalco): se compensa
  // para que los centímetros sean los de la calco y no los del lienzo.
  const cm = tam.cm / (lista ? 1 : 0.88);
  const xy = acotar(o, pos, tam.cm);
  const p = ubicar(o, xy, cm);
  // El acercamiento sigue a la calco, pero no MIENTRAS se arrastra: ahí el
  // objeto se correría por debajo del dedo. Al soltar, se acomoda.
  const f = ubicar(o, moviendo || xy, cm);
  const acotado = (v) => Math.max(0, Math.min(100, 50 + (v - 50) * (ZOOM / (ZOOM - 1))));
  const foco = { x: acotado(f.left), y: acotado(f.top) };

  // Con un configurador atrás, "elegido" es lo que se eligió ALLÁ: sin tamaño
  // todavía se dibuja en 6 cm, pero ningún botón figura marcado y tocar 6 lo elige.
  const tamElegido = onTamano ? tamano : tam.id;

  const elegirSup = (id) => {
    if (id === sup) return;
    setSup(id);
    setPos(OBJETOS[id].centro);
    trackProductPreview({ accion: 'superficie', superficie: id, origen });
  };
  const elegirTam = (id) => {
    if (id === tamElegido) return;
    setTamLocal(id);
    onTamano?.(id);
    trackProductSizeChange({ size: id, origen });
  };
  const elegirMat = (id) => {
    if (id === mat) return;
    setMat(id);
    setCerca(true); // a escala real no se llega a ver la diferencia entre materiales
    trackMaterialPreview({ material: id, origen });
  };
  const mover = (nueva) => {
    setPos(acotar(o, nueva, tam.cm));
    if (movidas.current.has(sup)) return;
    movidas.current.add(sup); // una vez por superficie, no por movimiento
    trackProductPreview({ accion: 'mover', superficie: sup, origen });
  };

  const onDown = (e) => {
    if (e.pointerType === 'mouse' && e.button) return;
    const r = escena.current.getBoundingClientRect();
    arrastre.current = { x: e.clientX, y: e.clientY, de: xy, k: encuadre(o).lado / r.width };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setMoviendo(xy);
  };
  const onMove = (e) => {
    const a = arrastre.current;
    if (!a) return;
    const dx = (e.clientX - a.x) * a.k;
    const dy = (e.clientY - a.y) * a.k;
    if (Math.hypot(dx, dy) < 1.5) return;
    mover([a.de[0] + dx, a.de[1] + dy]);
  };
  const onUp = () => {
    arrastre.current = null;
    setMoviendo(null);
  };
  const onKey = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    mover([xy[0] + d[0] * ef.pasoTeclado * 2, xy[1] + d[1] * ef.pasoTeclado * 2]);
  };

  if (falla) return null;
  const elegido = getMaterial(mat);
  const esHolo = mat === MATERIAL_HOLOGRAFICO_ID;

  return (
    <div className={className} data-clarity-mask="true">
      <div className="relative rounded-2xl overflow-hidden bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.16),rgba(255,255,255,0.03)_72%)]">
        <div ref={escena} className="escena sim__escena" style={{ transform: cerca ? `scale(${ZOOM})` : 'none', transformOrigin: `${foco.x}% ${foco.y}%` }}>
          <div key={sup} className="escena__capa escena__objeto"><DibujoObjeto id={sup} /></div>
          {src && (
            <button
              type="button"
              className="sim__calco"
              data-material={mat}
              aria-label={`Tu calco sobre: ${o.nombre}. Movela con las flechas del teclado`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onKeyDown={onKey}
              style={{
                left: `${p.left}%`, top: `${p.top}%`, width: `${p.width}%`,
                transform: `translate(-50%, -50%) scaleX(${angostar(o, xy[0]).toFixed(3)})`
              }}
            >
              <img src={src} alt="" draggable={false} />
              {esHolo ? <Holo src={src} zona={escena} /> : <span className="sim__luz" style={{ '--holo-mascara': `url("${src}")` }} aria-hidden="true" />}
              {verCorte && contorno && (
                <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true"><path d={contorno} className="corte" /></svg>
              )}
            </button>
          )}
        </div>
        <button type="button" aria-pressed={cerca} onClick={() => setCerca((v) => !v)}
          className="absolute right-2 bottom-2 min-h-[44px] px-4 rounded-full bg-black/65 border border-white/20 text-white text-sm font-semibold">
          {cerca ? 'Alejar' : 'Acercar'}
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-white/60">
        Simulación aproximada · {tam.label} a escala · Arrastrala para moverla
      </p>

      <div role="group" aria-label="Dónde la vas a pegar" className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        {superficies.map((id) => (
          <button key={id} type="button" aria-pressed={id === sup} onClick={() => elegirSup(id)} className={chip(id === sup)}>
            {OBJETOS[id].nombre}
          </button>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <div role="group" aria-label="Tamaño" className="flex gap-1.5">
          {TAMANOS.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tamElegido} onClick={() => elegirTam(t.id)} className={chip(t.id === tamElegido)}>
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={verCorte} onClick={() => setVerCorte((v) => !v)} className={chip(verCorte)}>
          Línea de corte
        </button>
      </div>

      <div role="group" aria-label="Compará materiales" className="mt-2 flex flex-wrap gap-1.5">
        {MATERIALES.map((m) => (
          <button key={m.id} type="button" aria-pressed={m.id === mat} onClick={() => elegirMat(m.id)} className={chip(m.id === mat)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="mt-2 min-h-[44px] flex flex-wrap items-center gap-x-3 text-sm text-white/65">
        <p>
          {elegido?.descripcion}
          {esHolo && ` +${formatPrice(RECARGO_HOLOGRAFICO.porCalco)} c/u, desde ${RECARGO_HOLOGRAFICO.minimo} calcos.`}
        </p>
        {onMaterial && material && mat !== material && (
          <button type="button" onClick={() => onMaterial(mat)} className="min-h-[44px] font-semibold text-white underline decoration-white/40 underline-offset-4">
            Elegir este material
          </button>
        )}
      </div>
    </div>
  );
}
