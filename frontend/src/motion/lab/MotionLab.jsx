import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { cotizarCalcos } from '../../config/pricing.js';
import { MOTION, EFECTOS, IDS_EFECTOS } from '../config.js';
import { ajustar, efecto, ms, nivel, restaurar, useEfecto, variablesCss } from '../estado.js';
import { CALCOS_DEMO } from '../calcos.js';
import { volarAlCarrito } from '../vuelo.js';
import { VitrinaConsumo, VitrinaNegocio } from '../SeccionVitrina.jsx';
import Simulador from '../Simulador.jsx';
import HistoriaScroll from '../HistoriaScroll.jsx';
import Holo from '../Holo.jsx';
import Kinetic from '../Kinetic.jsx';
import ProgresoArmado from '../ProgresoArmado.jsx';
import BotonMagnetico from '../BotonMagnetico.jsx';
import CalcoDespegable from '../CalcoDespegable.jsx';

/**
 * /motion-lab — los 13 efectos con los componentes REALES del sitio, no copias:
 * lo que se ve acá es lo que corre en la tienda. Solo en desarrollo (App.jsx).
 *
 * Los controles usan `ajustar()`, que vive en memoria: recargar vuelve a lo que
 * dice `motion/config.js`. Para dejar un cambio fijo, se edita ese archivo.
 */
const espera = (t) => new Promise((ok) => setTimeout(ok, t));

/** Mueve un cursor de mentira por encima de `el`, para probar lo que sigue al mouse. */
async function pasarCursor(el, vueltas = 1) {
  if (!el) return;
  const pasos = 48 * vueltas;
  for (let i = 0; i <= pasos; i++) {
    const r = el.getBoundingClientRect();
    const a = (i / 48) * Math.PI * 2;
    const x = r.left + r.width * (0.5 + 0.38 * Math.cos(a));
    const y = r.top + r.height * (0.5 + 0.38 * Math.sin(a));
    (document.elementFromPoint(x, y) || el).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' }));
    await espera(24);
  }
  document.body.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 0, clientY: 0, pointerType: 'mouse' }));
}
async function recorrer(el, dur) {
  const r = el.getBoundingClientRect();
  const de = r.top + scrollY;
  const hasta = de + Math.max(0, r.height - innerHeight);
  const t0 = performance.now();
  while (performance.now() - t0 < dur) {
    scrollTo({ top: de + (hasta - de) * ((performance.now() - t0) / dur), behavior: 'instant' });
    await new Promise(requestAnimationFrame);
  }
}

const Calco = ({ n = 0, ...p }) => <img src={CALCOS_DEMO[n]} alt="" {...p} />;

function DemoPreview({ api }) {
  const caja = useRef(null);
  api.current = async () => {
    for (const b of [...caja.current.querySelectorAll('[aria-label="Dónde la vas a pegar"] button')]) {
      b.click();
      await espera(650);
    }
  };
  return <div ref={caja} className="max-w-md mx-auto"><Simulador url={CALCOS_DEMO[0]} lista origen="lab" /></div>;
}
function DemoVitrina({ api, negocio }) {
  const control = useRef(null);
  api.current = async () => { control.current?.reproducir(); await espera(5000); };
  return negocio ? <VitrinaNegocio control={control} /> : <VitrinaConsumo control={control} pagina="lab" />;
}
function DemoScroll({ api }) {
  const caja = useRef(null);
  api.current = () => recorrer(caja.current, 6500);
  return <div ref={caja}><HistoriaScroll /></div>;
}
function DemoCarrito({ api }) {
  const foto = useRef(null);
  api.current = async () => { volarAlCarrito(foto.current); await espera(900); };
  return (
    <div className="grid place-items-center gap-3">
      <img ref={foto} src={CALCOS_DEMO[0]} alt="" className="w-40 h-40 object-contain" />
      <p className="text-sm text-white/60">Vuela al carrito del header. No agrega nada.</p>
    </div>
  );
}
function DemoTilt({ api }) {
  const caja = useRef(null);
  api.current = () => pasarCursor(caja.current, 1.5);
  return (
    <div ref={caja} data-tilt="calco" className="sticker-card w-52 aspect-square mx-auto grid place-items-center">
      <Calco className="w-40 h-40 object-contain" />
    </div>
  );
}
function DemoHolo({ api }) {
  const caja = useRef(null);
  api.current = () => pasarCursor(caja.current, 1.5);
  return (
    <div ref={caja} className="relative w-64 h-64 mx-auto">
      <Calco className="absolute inset-0 w-full h-full object-contain" />
      <Holo src={CALCOS_DEMO[0]} zona={caja} />
    </div>
  );
}
function DemoProgreso({ api }) {
  const [n, setN] = useState(0);
  api.current = async () => {
    for (let i = 0; i <= 10; i++) { setN(i); await espera(260); }
    await espera(900);
  };
  const elegidas = Array.from({ length: n }, (_, i) => ({ id: `l${i}`, image: CALCOS_DEMO[i % CALCOS_DEMO.length] }));
  return (
    <div className="max-w-sm mx-auto">
      <ProgresoArmado elegidas={elegidas} total={n} meta={10} min={10} cot={cotizarCalcos(10)} packLabel="lab" />
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn-secondary" onClick={() => setN((x) => Math.min(10, x + 1))}>Sumar</button>
        <button type="button" className="btn-secondary" onClick={() => setN((x) => Math.max(0, x - 1))}>Quitar</button>
      </div>
    </div>
  );
}
function DemoKinetic({ api }) {
  const ef = useEfecto('kinetic');
  const [i, setI] = useState(0);
  const palabras = ['termo.', 'notebook.', 'celular.', 'botella.', 'mundo.'];
  api.current = async () => {
    for (let n = 1; n <= palabras.length; n++) { setI(n % palabras.length); await espera(ms(900, ef)); }
  };
  return (
    <div style={{ '--kt': `${ms(ef.ms, ef)}ms` }}>
      <Kinetic fijo="Personalizá tu" palabras={palabras} indice={i} frase="Personalizá tu termo" className="font-display font-black text-5xl text-center" />
    </div>
  );
}
function DemoParallax({ api }) {
  api.current = async () => {
    const y = scrollY;
    for (const d of [260, -260, 0]) { scrollTo({ top: y + d, behavior: 'smooth' }); await espera(700); }
  };
  return (
    <div className="relative h-72 overflow-hidden rounded-2xl bg-white/[0.04]">
      {[[0.35, 90, '12%'], [0.18, 130, '40%'], [0.06, 170, '66%']].map(([f, w, left], n) => (
        <span key={f} data-parallax={f} className="absolute top-20" style={{ left, width: w }}><Calco n={n} className="w-full" /></span>
      ))}
    </div>
  );
}
function DemoPagina({ api }) {
  const [ficha, setFicha] = useState(false);
  api.current = async () => {
    for (const v of [true, false]) {
      if (efecto('pagina').activo && document.startViewTransition) {
        const { flushSync } = await import('react-dom');
        await document.startViewTransition(() => flushSync(() => setFicha(v))).finished;
      } else setFicha(v);
      await espera(400);
    }
  };
  return (
    <div className={`h-72 flex items-center ${ficha ? 'justify-start gap-6' : 'justify-end'}`}>
      <Calco className={ficha ? 'w-60' : 'w-24'} style={{ viewTransitionName: 'calco-lab' }} />
      {ficha && <p className="font-display font-extrabold text-2xl">La ficha</p>}
    </div>
  );
}
function DemoMagnetico({ api }) {
  const caja = useRef(null);
  api.current = () => pasarCursor(caja.current.querySelector('[data-magnetico]'), 1.5);
  return <div ref={caja} className="grid place-items-center h-32"><BotonMagnetico className="btn-primary">Creá tus calcos</BotonMagnetico></div>;
}
function DemoPeel({ api }) {
  const ctl = useRef(null);
  api.current = async () => { ctl.current?.reproducir(); await espera(1700); };
  return (
    <div className="grid sm:grid-cols-2 gap-6 items-center">
      <div className="relative h-72"><CalcoDespegable src={CALCOS_DEMO[0]} completo soporte="rgba(255,255,255,0.14)" api={ctl} /></div>
      <div data-peel className="sticker-card relative w-44 aspect-square mx-auto"><Calco n={1} className="absolute inset-3 w-[calc(100%-24px)] h-[calc(100%-24px)] object-contain" /></div>
    </div>
  );
}

const DEMOS = {
  preview: DemoPreview, reveal: DemoVitrina, scroll: DemoScroll, carrito: DemoCarrito, tilt: DemoTilt, holo: DemoHolo,
  progreso: DemoProgreso, morph: (p) => <DemoVitrina {...p} negocio />, kinetic: DemoKinetic, parallax: DemoParallax,
  pagina: DemoPagina, magnetico: DemoMagnetico, peel: DemoPeel
};

function Rango({ label, valor, onChange }) {
  return (
    <label className="flex items-center gap-2 text-xs text-white/70">
      {label}
      <input type="range" min="0.25" max="2" step="0.05" value={valor} onChange={(e) => onChange(Number(e.target.value))} className="w-24 accent-[#FF1B8D]" />
      <output className="tabular-nums w-10">{valor.toFixed(2)}×</output>
    </label>
  );
}

function Tarjeta({ id, registro, solo, inicial }) {
  const base = EFECTOS[id];
  const Demo = DEMOS[id];
  const api = useRef(null);
  const caja = useRef(null);
  const [vuelta, setVuelta] = useState(0);
  const [aj, setAj] = useState(inicial);
  const [mobile, setMobile] = useState(false);
  const cambiar = (c) => {
    const nuevo = { ...aj, ...c };
    setAj(nuevo);
    ajustar({ efectos: { [id]: nuevo } });
  };
  registro.current[id] = async () => {
    caja.current?.scrollIntoView({ block: "start", behavior: 'instant' });
    await espera(350);
    await api.current?.();
  };
  return (
    <section ref={caja} data-efecto={id} className="card-glass p-4 md:p-6 mb-6 scroll-mt-24" style={variablesCss(MOTION, aj)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5">
        <h2 className="font-display font-extrabold text-lg mr-auto">{String(base.n).padStart(2, '0')} · {base.nombre}</h2>
        <button type="button" className="btn-primary !py-2 !px-4 text-sm" onClick={() => registro.current[id]()}>Reproducir</button>
        <button type="button" className="btn-secondary !py-2 !px-4 text-sm" onClick={() => setVuelta((v) => v + 1)}>Reiniciar</button>
        <Rango label="Intensidad" valor={aj.intensidad} onChange={(intensidad) => cambiar({ intensidad })} />
        <Rango label="Velocidad" valor={aj.velocidad} onChange={(velocidad) => cambiar({ velocidad })} />
        <label className="flex items-center gap-2 text-xs text-white/70">
          <input type="checkbox" checked={aj.activo} onChange={(e) => cambiar({ activo: e.target.checked })} /> Activo
        </label>
        {!solo && (
          <button type="button" aria-pressed={mobile} className="text-xs underline text-white/70 min-h-[44px]" onClick={() => setMobile((m) => !m)}>
            {mobile ? 'Ver desktop' : 'Ver mobile'}
          </button>
        )}
      </div>
      {mobile ? (
        <iframe title={`${base.nombre} en mobile`} className="block mx-auto w-[375px] h-[667px] rounded-3xl border border-white/20"
          src={`/motion-lab?solo=${id}&i=${aj.intensidad}&v=${aj.velocidad}&a=${aj.activo ? 1 : 0}`} />
      ) : (
        <Demo key={vuelta} api={api} />
      )}
    </section>
  );
}

export default function MotionLab() {
  const [params] = useSearchParams();
  const solo = IDS_EFECTOS.includes(params.get('solo')) ? params.get('solo') : null;
  const registro = useRef({});
  const [todos, setTodos] = useState('');
  const inicial = useMemo(
    () => ({ intensidad: Number(params.get('i')) || 1, velocidad: Number(params.get('v')) || 1, activo: params.get('a') !== '0' }),
    [params]
  );

  useEffect(() => {
    document.title = 'Motion Lab';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.append(meta);
    if (solo) ajustar({ efectos: { [solo]: inicial } });
    return () => { meta.remove(); restaurar(); };
  }, [solo, inicial]);

  const reproducirTodos = async () => {
    for (const id of IDS_EFECTOS) {
      setTodos(id);
      await registro.current[id]?.();
      await espera(300);
    }
    setTodos('');
  };

  return (
    <div className="page-gradient min-h-screen">
      <div className="container-app py-8">
        {!solo && (
          <header className="mb-8 flex flex-wrap items-center gap-4">
            <div className="mr-auto">
              <h1 className="font-display font-black text-4xl">Motion Lab</h1>
              <p className="text-white/60 text-sm mt-1">
                Nivel de este equipo: <strong>{nivel()}</strong>. Los ajustes se pierden al recargar; los fijos van en <code>src/motion/config.js</code>.
              </p>
            </div>
            <button type="button" className="btn-primary" disabled={!!todos} onClick={reproducirTodos}>
              {todos ? `Reproduciendo ${EFECTOS[todos].n}/13…` : 'Reproducir todos'}
            </button>
          </header>
        )}
        {(solo ? [solo] : IDS_EFECTOS).map((id) => <Tarjeta key={id} id={id} registro={registro} solo={!!solo} inicial={inicial} />)}
      </div>
    </div>
  );
}
