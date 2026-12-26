import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { trackSearch, trackSearchResultsView, trackSelectItem } from '../lib/analytics.js';
import { suggest } from '../lib/searchCatalog.js';
import { cargarCatalogo, cargarAliases } from '../lib/catalogoBusqueda.js';
import { BUSQUEDAS_SUGERIDAS, leerBusquedas, registrarBusqueda } from '../lib/busquedasSugeridas.js';
import { registrarSenal } from '../lib/popupEstado.js';
import { buscarDisenos } from '../lib/buscarDisenos.js';
import { cargarIndice, itemDeIndice } from '../lib/indiceBuscador.js';
import { aSticker, urlFicha } from '../lib/nombreDiseno.js';
import { DEFAULT_SIZE, priceForSize } from '../config/pricing.js';
import { CATEGORIES, categoryName } from '../data/categories.js';

/** Con diseños para mostrar, las categorías se achican: la lista entera tiene que entrar en un celular. */
const MAX_CATEGORIAS = 6;
const MAX_CATEGORIAS_CON_DISENOS = 3;
const MAX_DISENOS = 6;

/**
 * El buscador de EPICALCOS, en un solo lugar.
 *
 * Vivía adentro del `Hero` —input, fetch de los dos manifests, autocomplete,
 * submit y tracking, todo mezclado con el layout del hero—. Con el buscador
 * ahora en tres lugares de la Home (su propia sección, el modal del header y el
 * CTA final), dejarlo ahí significaba copiar esa lógica tres veces y bajar
 * `catalog.json` tres veces por visita. Los manifests se comparten en
 * `lib/catalogoBusqueda.js`; esto es sólo la interfaz.
 *
 * POR QUÉ ES PROTAGONISTA: 72 categorías y 6.757 diseños. Navegar por grilla
 * hasta encontrar "Taylor Swift" es imposible; escribirlo tarda dos segundos.
 * Desde la spec 048 encuentra también el diseño: "goku" lleva a las fichas de
 * Goku y no solo a la grilla de Anime.
 *
 * @param {object} props
 * @param {'md'|'lg'} [props.size]     `lg` = el de la sección y el CTA final
 * @param {boolean} [props.autoFocus]  el modal lo usa; también precarga los datos
 * @param {boolean} [props.chips]      mostrar búsquedas sugeridas y recientes
 * @param {string}  [props.origen]     de dónde salió la búsqueda (analytics)
 * @param {() => void} [props.onNavigate] avisar al padre (el modal se cierra)
 * @param {string} [props.placeholder]
 * @param {string} [props.className]
 */
export default function BuscadorCalcos({
  size = 'md',
  autoFocus = false,
  chips = false,
  origen = 'home',
  onNavigate,
  placeholder = 'Buscá Taylor Swift, Boca, Harry Potter, Argentina…',
  className = ''
}) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [q, setQ] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [catalogo, setCatalogo] = useState({});
  const [aliases, setAliases] = useState({ categorias: {}, rutas: {} });
  const [cargado, setCargado] = useState(false);
  const [recientes, setRecientes] = useState([]);
  const [indice, setIndice] = useState(undefined); // undefined = bajando · null = falló
  const [listo, setListo] = useState(false); // llegaron los tres archivos, o fallaron
  const [activa, setActiva] = useState(-1); // opción marcada con las flechas
  const idLista = useId();
  const ultimaMedida = useRef('');

  // Los manifests bajan en el primer focus para no tocar el LCP del Home. Con
  // `autoFocus` (el modal) bajan al montar: ahí la persona ya pidió buscar y
  // esperar al focus sería esperar de más.
  const cargarDatos = () => {
    if (cargado) return;
    setCargado(true);
    // Ninguna rechaza, y cada una se muestra apenas llega: `listo` es solo para medir.
    Promise.all([
      cargarCatalogo().then(setCatalogo),
      cargarAliases().then(setAliases),
      cargarIndice().then(setIndice)
    ]).then(() => setListo(true));
  };

  useEffect(() => {
    if (!autoFocus) return;
    cargarDatos();
    // El foco va en un frame posterior: en iOS, enfocar mientras el diálogo
    // todavía está animando no abre el teclado.
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus]);

  useEffect(() => {
    if (chips) setRecientes(leerBusquedas());
  }, [chips]);

  const sugerencias = useMemo(
    () => suggest(q, CATEGORIES, catalogo, aliases, MAX_CATEGORIAS),
    [q, catalogo, aliases]
  );
  const disenos = useMemo(() => {
    // "mi logo" o "por mayor" llevan a una página: ofrecer calcos ahí distrae.
    if (sugerencias[0]?.type === 'route') return [];
    const categorias = sugerencias.map((s) => s.to.replace('/categoria/', ''));
    return buscarDisenos(q, indice, MAX_DISENOS, categorias).disenos.map((d) => {
      const item = itemDeIndice(d);
      return { to: urlFicha(d.cat, item), sticker: aSticker(d.cat, categoryName(d.cat), item) };
    });
  }, [q, indice, sugerencias]);

  const opciones = [
    ...sugerencias
      .slice(0, disenos.length ? MAX_CATEGORIAS_CON_DISENOS : MAX_CATEGORIAS)
      .map((s) => ({ ...s, detalle: typeof s.count === 'number' ? `${s.count} diseños` : '' })),
    ...disenos.map(({ to, sticker }) => ({
      to,
      sticker,
      label: sticker.titulo,
      image: sticker.image,
      alt: sticker.alt,
      detalle: sticker.categoryLabel
    }))
  ];
  const mostrarSugerencias = abierto && opciones.length > 0;
  const idOpcion = (i) => `${idLista}-${i}`;

  // `search_results_view`: la búsqueda que se resuelve en el autocomplete y
  // nunca se envía. Se mide una vez por término, no en cada tecla.
  useEffect(() => {
    const termino = q.trim();
    // Se espera a los tres archivos: medir antes daba 0 diseños, o 0 categorías si
    // los alias llegaban últimos, en la primera búsqueda de cada visita. Se vio en
    // producción el 26/12/2026: en local llegan todos juntos y no aparece.
    if (termino.length < 2 || !listo || !(sugerencias.length + disenos.length)) return;
    if (ultimaMedida.current === termino) return;
    ultimaMedida.current = termino;
    trackSearchResultsView(termino, sugerencias.length, origen, disenos.length);
  }, [q, sugerencias, disenos, listo, origen]);

  const irA = (to, termino) => {
    if (termino) registrarBusqueda(termino);
    setAbierto(false);
    onNavigate?.();
    navigate(to);
  };

  const elegir = (o) => {
    if (o.sticker) trackSelectItem({ ...o.sticker, price: priceForSize(DEFAULT_SIZE) }, 'busqueda');
    irA(o.to, q.trim());
  };

  const onKeyDown = (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (!opciones.length) return;
    e.preventDefault(); // si no, el cursor salta al principio o al final del texto
    setAbierto(true);
    const paso = e.key === 'ArrowDown' ? 1 : -1;
    // -1 = el campo: de la última opción se vuelve a lo escrito, y viceversa.
    const n = opciones.length + 1;
    const sig = ((activa + 1 + paso + n) % n) - 1;
    setActiva(sig);
    document.getElementById(idOpcion(sig))?.scrollIntoView({ block: 'nearest' });
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (mostrarSugerencias && opciones[activa]) return elegir(opciones[activa]);
    const termino = q.trim();
    if (termino) {
      trackSearch(termino);
      // Una búsqueda es señal de interés para el popup de bienvenida (spec 026).
      registrarSenal('busqueda');
    }
    const params = new URLSearchParams();
    if (termino) params.set('q', termino);
    irA(`/categorias${params.toString() ? `?${params.toString()}` : ''}`, termino);
  };

  const buscarTermino = (termino) => {
    trackSearch(termino);
    registrarSenal('busqueda');
    irA(`/categorias?q=${encodeURIComponent(termino)}`, termino);
  };

  const grande = size === 'lg';

  return (
    <div className={`buscador ${className}`}>
      {/* El campo y la lista viven en su PROPIA caja relativa. Con la lista
          posicionada contra el `.buscador` entero, su `top: 100%` caía debajo de
          los chips y el desplegable aparecía flotando a media pantalla del
          input. */}
      <div className="buscador__caja">
      <form onSubmit={onSubmit} className={`buscador__campo ${grande ? 'buscador__campo--lg' : ''}`}>
        <span className="buscador__lupa" aria-hidden>🔎</span>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            cargarDatos();
            setQ(e.target.value);
            setActiva(-1);
            setAbierto(true);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => {
            cargarDatos();
            setAbierto(true);
          }}
          // El blur se difiere: sin eso, el click en una sugerencia puede cerrar
          // la lista antes de que el evento llegue a la opción.
          onBlur={() => setTimeout(() => setAbierto(false), 120)}
          placeholder={placeholder}
          className="buscador__input"
          aria-label="Buscar calcos"
          role="combobox"
          aria-expanded={mostrarSugerencias}
          aria-controls={idLista}
          aria-activedescendant={mostrarSugerencias && activa >= 0 ? idOpcion(activa) : undefined}
          aria-autocomplete="list"
          enterKeyHint="search"
          type="search"
        />
        <button type="submit" className="btn-primary buscador__submit">
          Buscar
        </button>
      </form>

      {mostrarSugerencias && (
        <ul id={idLista} className="buscador__lista" role="listbox" aria-label="Sugerencias">
          {opciones.map((o, i) => (
            // El foco se queda en el campo y la opción marcada se anuncia con
            // `aria-activedescendant`: es lo que un lector de pantalla espera de
            // un combobox, y permite seguir escribiendo sin volver atrás.
            <li
              key={o.to}
              id={idOpcion(i)}
              role="option"
              aria-selected={i === activa}
              onMouseDown={(e) => e.preventDefault()} // que el campo no pierda el foco
              onClick={() => elegir(o)}
              className={`buscador__opcion ${i === activa ? 'buscador__opcion--activa' : ''}`}
            >
              {/* Se vende una IMAGEN: una lista de nombres en gris obliga a
                  navegar para recién ahí ver si era eso lo que buscaba. Si la
                  portada da 404 se esconde y queda el emoji del label — un
                  ícono de imagen rota en la primera interacción del home no.
                  El `alt` va solo en los diseños: en una categoría la portada es
                  decorativa. */}
              {o.image && (
                <img
                  src={o.image}
                  alt={o.alt || ''}
                  loading="lazy"
                  decoding="async"
                  width={40}
                  height={40}
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  className="w-10 h-10 shrink-0 rounded-lg object-contain bg-white/5 p-0.5"
                />
              )}
              <span className="truncate flex-1 text-left">{o.label}</span>
              {o.detalle && <span className="shrink-0 text-xs text-white/40">{o.detalle}</span>}
            </li>
          ))}
        </ul>
      )}
      </div>

      {/* Los chips se esconden mientras hay sugerencias: son ejemplos para
          arrancar, y una vez que la persona escribió ya no ayudan — sólo le
          disputan la atención al resultado que estaba buscando. */}
      {chips && !mostrarSugerencias && (
        <div className="mt-5 space-y-4">
          {recientes.length > 0 && (
            <div>
              <p className="buscador__rotulo">Tus últimas búsquedas</p>
              <div className="buscador__chips">
                {recientes.map((t) => (
                  <button key={t} type="button" className="chip-busqueda" onClick={() => buscarTermino(t)}>
                    <span aria-hidden>🕘</span> {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <p className="buscador__rotulo">Lo que más buscan</p>
            <div className="buscador__chips">
              {BUSQUEDAS_SUGERIDAS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className="chip-busqueda"
                  onClick={() => buscarTermino(t)}
                  aria-label={`Buscar ${t}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
