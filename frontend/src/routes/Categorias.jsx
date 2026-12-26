import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Breadcrumbs from '../components/Breadcrumbs.jsx';
import CategoryCard from '../components/CategoryCard.jsx';
import StickerCard from '../components/StickerCard.jsx';
import SizePicker from '../components/SizePicker.jsx';
import DisenoPropioCard from '../components/DisenoPropioCard.jsx';
import { CATEGORIES, categoryName } from '../data/categories.js';
import { useSeo } from '../lib/seo.js';
import { searchCatalog, esOrdenValido, ORDEN_POR_DEFECTO } from '../lib/searchCatalog.js';
import { buscarDisenos } from '../lib/buscarDisenos.js';
import { cargarIndice, itemDeIndice } from '../lib/indiceBuscador.js';
import { aSticker } from '../lib/nombreDiseno.js';
import { rotacionesSinRepetir } from '../lib/portadas.js';
import { trackSearchNoResults, trackOrdenCatalogo } from '../lib/analytics.js';
import { contact } from '../config/site.js';
import { BULK_DISCOUNT_SHORT } from '../components/DiscountNote.jsx';

const OPCIONES_ORDEN = [
  { valor: 'az', label: 'A-Z' },
  { valor: 'disenos', label: 'Más diseños' }
];

const PAGINA_DISENOS = 24;

export default function Categorias() {
  const [params, setParams] = useSearchParams();
  // Término crudo (searchCatalog ya normaliza acentos/mayúsculas internamente).
  const q = (params.get('q') || '').trim();
  const ordenParam = params.get('orden');
  const orden = esOrdenValido(ordenParam) ? ordenParam : ORDEN_POR_DEFECTO;
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState({}); // slug -> { count, cover, portadas }
  const [aliases, setAliases] = useState({ categorias: {}, rutas: {} });
  // Diseños que están repetidos en dos carpetas (scripts/build-duplicados.mjs).
  const [duplicados, setDuplicados] = useState({});
  // Una semilla por visita: las portadas cambian cada vez que entrás, pero se
  // quedan quietas mientras estás en la página (si se recalcularan en cada
  // render, escribir en el buscador cambiaría todas las imágenes al tipear).
  const [semilla] = useState(() => Math.floor(Math.random() * 10000));

  useSeo({
    title: 'Categorías',
    description:
      'Explorá todas las categorías de calcos de EPICALCOS: anime, fútbol, memes, Disney, Pokémon y más. Elegí cada sticker, su tamaño y cantidad.',
    // Los resultados de búsqueda interna (?q=…) no se indexan.
    noindex: !!q
  });

  // Los dos JSON en paralelo y mezclados en UN estado: las cards no se pintan
  // hasta que llega el catálogo, así que si `portadas` viajara aparte la primera
  // pintada saldría con el diseño viejo y saltaría al bueno a la vista.
  // Si portadas.json no está, la grilla elige entre todos los diseños (como antes).
  useEffect(() => {
    Promise.all([
      fetch('/data/catalog.json').then((r) => (r.ok ? r.json() : [])),
      fetch('/data/portadas.json')
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
    ])
      .then(([list, portadas]) => {
        const map = {};
        for (const c of list) {
          map[c.slug] = { count: c.count, cover: c.cover, portadas: portadas[c.slug] };
        }
        setCatalog(map);
      })
      .catch(() => setCatalog({}));
  }, []);

  useEffect(() => {
    fetch('/data/aliases.json')
      .then((r) => (r.ok ? r.json() : { categorias: {}, rutas: {} }))
      .then(setAliases)
      .catch(() => {});
  }, []);

  // Si este fetch falla la grilla funciona igual: sin el mapa sólo se pierde la
  // garantía de que no se repita un diseño que está en dos carpetas.
  useEffect(() => {
    fetch('/data/duplicados.json')
      .then((r) => (r.ok ? r.json() : {}))
      .then(setDuplicados)
      .catch(() => {});
  }, []);

  const out = useMemo(
    () => searchCatalog(q, CATEGORIES, catalog, aliases, orden),
    [q, catalog, aliases, orden]
  );

  // Diseños que coinciden con la búsqueda (spec 048). El índice baja recién
  // cuando hay algo que buscar: quien entra a mirar la grilla no lo necesita.
  const [indice, setIndice] = useState(undefined); // undefined = bajando · null = falló
  const [visibles, setVisibles] = useState(PAGINA_DISENOS);
  useEffect(() => setVisibles(PAGINA_DISENOS), [q]);
  const hayQ = Boolean(q);
  useEffect(() => {
    if (hayQ) cargarIndice().then(setIndice);
  }, [hayQ]);
  const encontrados = useMemo(() => {
    if (!q || out.kind === 'route') return { total: 0, disenos: [] };
    return buscarDisenos(q, indice, Infinity, out.results.map((c) => c.slug));
  }, [q, indice, out]);
  // Sin categorías hay que esperar al índice antes de decir "no lo tenemos".
  const buscandoDisenos = out.kind === 'empty' && indice === undefined;
  const sinResultados = out.kind === 'empty' && !buscandoDisenos && encontrados.total === 0;

  // Portadas resueltas en conjunto: la primera categoría se queda con su diseño
  // y la que choca corre la rotación hasta uno libre. Depende del orden porque
  // el desempate es "el primero que llega se lo queda".
  const rotaciones = useMemo(
    () => rotacionesSinRepetir(out.results, catalog, semilla, duplicados),
    [out.results, catalog, semilla, duplicados]
  );

  // Intención comercial ("mi logo", "por mayor"…) → a la página de mayor margen.
  useEffect(() => {
    if (out.kind === 'route') navigate(out.route, { replace: true });
  }, [out.kind, out.route, navigate]);

  // Trackear el estado vacío (sin este evento no se puede medir la mejora).
  const catalogReady = Object.keys(catalog).length > 0;
  useEffect(() => {
    if (sinResultados && q && catalogReady) trackSearchNoResults(q);
  }, [q, sinResultados, catalogReady]);

  const setQ = (val) => {
    const next = new URLSearchParams(params);
    if (val) next.set('q', val);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  // El orden viaja en la URL: sobrevive al refresh, al botón "atrás" y a
  // compartir el link. El default no ensucia la URL.
  const setOrden = (val) => {
    if (val === orden) return;
    const next = new URLSearchParams(params);
    if (val === ORDEN_POR_DEFECTO) next.delete('orden');
    else next.set('orden', val);
    setParams(next, { replace: true });
    trackOrdenCatalogo(val);
  };

  const whatsappHref = `${contact.whatsappUrl}?text=${encodeURIComponent(
    `Hola! Busqué "${q}" en la web y no lo encontré. ¿Lo pueden hacer?`
  )}`;

  return (
    <div className="page-gradient min-h-screen">
      <div className="container-app py-10">
        <Breadcrumbs items={[{ name: 'Inicio', to: '/' }, { name: 'Categorías' }]} />

        {/* Sin calcos de fondo (28/9/2026): aun desvanecidas al costado del
            texto, se veían como manchas cortadas contra el borde de abajo.
            Pedido de Mariano: "queda feo". */}
        <header className="mb-8">
          <div className="py-2">
            <span className="badge badge-soft mb-3">Catálogo</span>
            <h1 className="font-display font-extrabold text-4xl md:text-5xl">
              <span className="gradient-text">Categorías</span>
            </h1>
            <p className="text-white/80 mt-3 max-w-xl">
              Elegí una categoría y armá tu pedido calco por calco. {BULK_DISCOUNT_SHORT}.
            </p>
          </div>
        </header>

        {/* La puerta a los personalizados, antes que el buscador (spec 031,
            enmienda E-1). Va fuera del bloque que espera el catálogo: tiene que
            existir apenas carga la página para que el link #diseno-propio del
            Home baje directo hasta acá. */}
        <DisenoPropioCard />

        {/* Buscador */}
        <div className="card-glass p-4 mb-6 flex items-center gap-3">
          <span className="text-white/50" aria-hidden>🔎</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscá lo que quieras: Goku, mate, mi logo…"
            className="flex-1 bg-transparent outline-none py-1.5 text-white placeholder:text-white/40"
            aria-label="Buscar en el catálogo"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ('')}
              className="shrink-0 grid place-items-center min-w-[44px] min-h-[44px] -my-2 text-white/50 hover:text-white"
              aria-label="Limpiar búsqueda"
            >
              ✕
            </button>
          )}
        </div>

        {/* Orden — sólo con el listado completo. Cuando hay búsqueda los
            resultados vienen por relevancia (el mejor match primero) y un
            selector que no hace nada confunde más de lo que ayuda. */}
        {out.kind === 'all' && (
          <div className="flex flex-wrap items-center gap-2 mb-6" role="group" aria-label="Ordenar categorías">
            <span className="text-xs uppercase tracking-wider text-white/50 mr-1">Ordenar</span>
            {OPCIONES_ORDEN.map((o) => (
              <button
                key={o.valor}
                type="button"
                onClick={() => setOrden(o.valor)}
                aria-pressed={orden === o.valor}
                className={`min-h-[44px] px-4 rounded-full text-sm font-semibold border transition-colors ${
                  orden === o.valor
                    ? 'bg-white/15 border-white/30 text-white'
                    : 'bg-white/5 border-white/10 text-white/70 hover:text-white hover:border-white/25'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}

        {/* Resultados */}
        {out.kind === 'route' ? (
          <p className="text-white/50 py-10 text-center">Te llevamos a la página indicada…</p>
        ) : !catalogReady || buscandoDisenos ? (
          <p className="text-white/50 py-10 text-center">Cargando catálogo…</p>
        ) : sinResultados ? (
          <div className="card-glass p-8 text-center" aria-live="polite">
            <p className="font-display font-extrabold text-xl">
              No tenemos “{q}” en el catálogo… todavía.
            </p>
            <p className="text-white/60 mt-2">
              Mandanos tu diseño y te lo hacemos. {BULK_DISCOUNT_SHORT}.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <a
                className="btn-primary min-h-[44px]"
                target="_blank"
                rel="noopener noreferrer"
                href={whatsappHref}
              >
                Consultar por WhatsApp
              </a>
              <button type="button" onClick={() => setQ('')} className="btn-ghost min-h-[44px]">
                Limpiar búsqueda
              </button>
            </div>

            {out.suggestions.length > 0 && (
              <>
                <p className="text-xs text-white/40 mt-6 uppercase tracking-wider">O mirá estas</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {out.suggestions.map((c) => (
                    <Link key={c.slug} to={`/categoria/${c.slug}`} className="badge badge-soft">
                      {c.emoji} {c.name} · {catalog[c.slug]?.count}
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <>
          {out.results.length > 0 && (
          <div className="grid-rise grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {out.results.map((c) => (
              <CategoryCard
                key={c.slug}
                slug={c.slug}
                name={c.name}
                emoji={c.emoji}
                cover={catalog[c.slug]?.cover}
                count={catalog[c.slug]?.count}
                portadas={catalog[c.slug]?.portadas}
                rotation={rotaciones[c.slug] || 0}
              />
            ))}
          </div>
          )}
          {encontrados.total > 0 && (
            <section className={out.results.length > 0 ? 'mt-10' : ''} aria-label="Diseños que coinciden">
              <h2 className="font-display font-extrabold text-2xl mb-4" aria-live="polite">
                Diseños que coinciden ({encontrados.total})
              </h2>
              <SizePicker className="mb-3" />
              <div className="grid gap-2 sm:gap-3 grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                {encontrados.disenos.slice(0, visibles).map((d) => (
                  <StickerCard
                    key={`${d.cat}-${d.num}`}
                    sticker={aSticker(d.cat, categoryName(d.cat), itemDeIndice(d))}
                    listName="busqueda"
                  />
                ))}
              </div>
              {visibles < encontrados.total && (
                <div className="text-center mt-8">
                  <button type="button" onClick={() => setVisibles((v) => v + PAGINA_DISENOS)} className="btn-secondary">
                    Ver más diseños ({encontrados.total - visibles} restantes)
                  </button>
                </div>
              )}
            </section>
          )}
          </>
        )}
      </div>
    </div>
  );
}
