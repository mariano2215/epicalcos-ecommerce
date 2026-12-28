import { useEffect, useRef, useState } from 'react';
import { ARCHIVO, recomendacionPx, formatosLegibles } from '../../config/personalizados.js';
import { uploadDesign, uploadEnabled } from '../../services/uploadService.js';
import { comprimirImagen } from '../../lib/comprimirImagen.js';

let uid = 0;
// El id viaja dentro del id de la línea del carrito (`custom:{tamano}:{corte}:{fileId}`),
// que se persiste en localStorage: si al recargar volviéramos a emitir "f1", el
// diseño nuevo se mergearía con la línea vieja. Por eso lleva el timestamp.
const nextId = () => `f${Date.now().toString(36)}${++uid}`;
const ext = (name) => name.split('.').pop()?.toLowerCase() || '';

/*
 * Medidas de la mini Polaroid, compartidas por la tarjeta y por el casillero
 * de "Sumar": los dos arman la misma caja (borde de 6 px, ventana 3:4, pie de
 * 24 px) para medir lo mismo aunque el casillero quede solo en una fila. Si se
 * cambia una medida en un lado y no en el otro, la grilla vuelve a quedar
 * despareja, que es justo lo que esto vino a arreglar.
 */
const POLAROID_MARCO = 'p-1.5';
const POLAROID_VENTANA = 'aspect-[3/4]';
const POLAROID_PIE = 'h-6';

/**
 * Una foto cargada, dibujada como la Polaroid que va a recibir el cliente:
 * marco blanco, ventana vertical 3:4 (la de las fotos de la ficha) y el pie más
 * ancho con el número y el estado de la subida.
 *
 * La foto va con `object-cover`: llena la ventana sin importar su proporción.
 * Antes, en la lista, cada miniatura usaba `object-contain` y una panorámica
 * quedaba como una tira y una vertical como un palito; además el renglón de
 * peso y píxeles saltaba a dos líneas en unas filas y en otras no, y ningún
 * cuadrante medía lo mismo. Acá todo lo que varía por foto (nombre, aviso de
 * resolución, error) sale de la tarjeta: va al `title`, al `aria-label` o a la
 * lista de notas debajo de la grilla.
 */
function TarjetaPolaroid({ a, n, subidaActiva, onQuitar }) {
  const enCola = subidaActiva && !a.uploading && !a.url && !a.error;
  return (
    <li className="relative">
      <figure className={`${POLAROID_MARCO} rounded-[3px] bg-white shadow-md shadow-black/40`}>
        <div className={`relative ${POLAROID_VENTANA} overflow-hidden bg-neutral-200`}>
          {a.preview ? (
            <img
              src={a.preview}
              alt={`Foto ${n}`}
              title={a.nombre}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-2xl" role="img" aria-label={`Foto ${n}, sin vista previa`}>
              🖼️
            </div>
          )}
          {a.error && <div className="absolute inset-0 bg-black/55" aria-hidden="true" />}
          {(a.aviso || a.error) && (
            <span
              className={`absolute left-1 top-1 grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${
                a.error ? 'bg-brand-pink text-white' : 'bg-brand-yellow text-black'
              }`}
              aria-hidden="true"
            >
              !
            </span>
          )}
        </div>
        <figcaption className={`${POLAROID_PIE} flex items-center justify-between gap-1 px-0.5 text-[11px] font-semibold text-neutral-500`}>
          <span aria-hidden="true">{n}</span>
          {a.uploading && (
            <span
              className="h-1 flex-1 max-w-[3.5rem] overflow-hidden rounded-full bg-neutral-200"
              role="progressbar"
              aria-label={`Subiendo foto ${n}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={a.progress}
            >
              <span className="block h-full bg-brand-fuchsia transition-[width]" style={{ width: `${a.progress}%` }} />
            </span>
          )}
          {a.url && (
            <span className="text-emerald-600">
              <span aria-hidden="true">✓</span>
              <span className="sr-only">Foto {n} subida</span>
            </span>
          )}
          {enCola && <span className="font-medium text-neutral-400">en cola</span>}
          {a.error && <span className="text-red-600">error</span>}
        </figcaption>
      </figure>
      {/* 44 × 44 de área táctil aunque el círculo que se ve sea de 24: con el
          pulgar, una X chica en una foto de 90 px se erra o se toca la de al lado. */}
      <button
        type="button"
        data-quitar
        onClick={(e) => onQuitar(a.id, e)}
        aria-label={`Quitar foto ${n} (${a.nombre})`}
        className="group absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-full focus-visible:outline-none"
      >
        <span
          className="grid h-6 w-6 place-items-center rounded-full bg-black/70 text-sm leading-none text-white shadow ring-1 ring-white/30 transition-colors group-hover:bg-black/90 group-focus-visible:ring-2 group-focus-visible:ring-brand-fuchsia"
          aria-hidden="true"
        >
          ×
        </span>
      </button>
    </li>
  );
}

/**
 * Subida de hasta {max} archivos. Valida formato/peso/resolución por archivo (la
 * resolución es AVISO, no bloqueo). Si Cloudinary está configurado, sube cada
 * archivo y guarda su URL; si no, queda solo el nombre (se manda por WhatsApp).
 *
 * El copy es parametrizable para reusar el componente fuera del configurador
 * (ej. fotos en Polaroid): `paso` (badge numérico; null lo oculta), `titulo`,
 * `sustantivo` (plural para los avisos), `formatos` aceptados y `descripcion`.
 *
 * `bloqueo` desactiva la zona de subida con un motivo (el configurador exige
 * elegir tamaño y corte antes, porque cada diseño entra al carrito con esa
 * especificación ya puesta). `apiRef` recibe `{ quitar(id) }` para que el padre
 * pueda sacar un archivo de la lista (ej. si su línea se borró desde el carrito).
 *
 * `vista` decide cómo se muestran los archivos ya cargados:
 * - `'lista'` (default): una fila por archivo con nombre, peso y píxeles. Es lo
 *   que sirve para diseños y logos, donde el nombre importa y puede haber PDF o
 *   AI sin miniatura.
 * - `'polaroid'`: grilla de mini Polaroid. Ver `TarjetaPolaroid`.
 *
 * `estirar` (desde `lg`) hace que la card llene el alto de su celda y que el
 * dropzone crezca con ella. Lo usa FixedProductPage para que la subida termine
 * a la misma altura que la ficha de al lado.
 *
 * @param {{ tamanoCm: number|null, max?: number, paso?: number|null, titulo?: string,
 *           sustantivo?: string, formatos?: string[], descripcion?: import('react').ReactNode,
 *           preset?: string, bloqueo?: import('react').ReactNode, vista?: 'lista'|'polaroid',
 *           estirar?: boolean,
 *           apiRef?: import('react').MutableRefObject<{quitar:(id:string)=>void}|null>,
 *           onChange: (items:Array<{id,nombre,pesoMB,url}>) => void,
 *           onAdd?: (info:{nombre,pesoMB}) => void }} props
 */
export default function SubidaArchivo({
  tamanoCm,
  max = ARCHIVO.maxArchivos,
  paso = 5,
  titulo = 'Subí tu diseño',
  sustantivo = 'diseños',
  formatos = ARCHIVO.formatos,
  descripcion,
  preset,
  bloqueo,
  vista = 'lista',
  estirar = false,
  onVista,
  apiRef,
  onChange,
  onAdd
}) {
  const inputRef = useRef(null);
  const grillaRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const [archivos, setArchivos] = useState([]); // { id, nombre, pesoMB, width, height, preview, aviso, url, uploading, progress, error }
  const [errorGlobal, setErrorGlobal] = useState('');

  // Reportar la lista válida al padre cada vez que cambia.
  useEffect(() => {
    onChange(archivos.map((a) => ({ id: a.id, nombre: a.nombre, pesoMB: a.pesoMB, url: a.url || null })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archivos]);

  // La vista previa va APARTE de `onChange`: lo de `onChange` termina en la línea
  // del carrito, y ahí no puede entrar una URL `blob:` que muere al recargar.
  const primera = archivos.find((a) => a.preview)?.preview || null;
  useEffect(() => {
    onVista?.(primera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primera]);

  const patch = (id, cambios) =>
    setArchivos((list) => list.map((a) => (a.id === id ? { ...a, ...cambios } : a)));

  const medirImagen = (file) =>
    new Promise((resolve) => {
      if (!ARCHIVO.formatosRaster.includes(ext(file.name))) return resolve({ width: null, height: null });
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight, preview: url });
      img.onerror = () => resolve({ width: null, height: null });
      img.src = url;
    });

  // Cola de subidas: con 50 o 100 archivos, largar todas las requests juntas las
  // estrangula entre sí (progreso congelado y timeouts en 4G). Subimos de a
  // `ARCHIVO.subidasEnParalelo` y el resto espera turno.
  const cola = useRef([]);
  const enVuelo = useRef(0);

  const subirUno = async (id, file) => {
    patch(id, { uploading: true, progress: 0, error: '' });
    try {
      const url = await uploadDesign(file, { preset, onProgress: (pct) => patch(id, { progress: pct }) });
      patch(id, { uploading: false, url: url || null });
    } catch {
      patch(id, { uploading: false, error: 'No se pudo subir — mandalo por WhatsApp.' });
    }
  };

  const bombearCola = () => {
    while (enVuelo.current < ARCHIVO.subidasEnParalelo && cola.current.length) {
      const { id, file } = cola.current.shift();
      enVuelo.current += 1;
      subirUno(id, file).finally(() => {
        enVuelo.current -= 1;
        bombearCola();
      });
    }
  };

  const subir = (id, file) => {
    if (!uploadEnabled) return;
    cola.current.push({ id, file });
    bombearCola();
  };

  const procesarUno = async (file, cupo) => {
    const e = ext(file.name);
    if (!formatos.includes(e)) {
      // Mismo helper que el texto de ayuda: el error tiene que nombrar los
      // formatos igual que la línea de arriba, o el cliente lee dos listas.
      setErrorGlobal(`Formato .${e} no soportado. Usá ${formatosLegibles(formatos)}.`);
      return false;
    }
    if (cupo <= 0) return false;

    // La compresión va ANTES de validar el peso: una foto de 30 MB del celular
    // queda en ~1 MB y entra igual. Los vectoriales (PDF/SVG/AI) pasan intactos.
    const listo = await comprimirImagen(file, { maxMB: ARCHIVO.pesoMaximoMB });
    const optimizado = listo !== file;
    const pesoMB = listo.size / (1024 * 1024);
    if (pesoMB > ARCHIVO.pesoMaximoMB) {
      setErrorGlobal(
        optimizado
          ? `"${file.name}" quedó en ${pesoMB.toFixed(1)} MB incluso optimizado. El máximo es ${ARCHIVO.pesoMaximoMB} MB — mandalo por WhatsApp.`
          : `"${file.name}" pesa ${pesoMB.toFixed(1)} MB. El máximo es ${ARCHIVO.pesoMaximoMB} MB.`
      );
      return false;
    }

    // Medimos el archivo que REALMENTE se sube: el aviso de resolución tiene que
    // hablar de lo que se va a imprimir.
    const { width, height, preview } = await medirImagen(listo);
    let aviso = '';
    if (width && tamanoCm) {
      const min = recomendacionPx(tamanoCm);
      if (Math.min(width, height) < min) {
        aviso = `${width}×${height} px — para ${tamanoCm} cm recomendamos ≥ ${min}×${min} px. Igual sirve.`;
      }
    }
    const id = nextId();
    setArchivos((list) => [
      ...list,
      {
        id,
        nombre: file.name,
        pesoMB: Number(pesoMB.toFixed(2)),
        pesoOriginalMB: optimizado ? Number((file.size / (1024 * 1024)).toFixed(2)) : null,
        optimizado,
        width,
        height,
        preview,
        aviso,
        url: null,
        uploading: false,
        progress: 0,
        error: ''
      }
    ]);
    if (onAdd) onAdd({ nombre: file.name, pesoMB: Number(pesoMB.toFixed(2)) });
    subir(id, listo);
    return true;
  };

  const procesar = async (fileList) => {
    setErrorGlobal('');
    const files = Array.from(fileList);
    let cupo = max - archivos.length;
    if (files.length > cupo) {
      setErrorGlobal(`Podés subir hasta ${max} ${sustantivo}. Se tomaron los primeros ${Math.max(cupo, 0)}.`);
    }
    for (const file of files) {
      if (cupo <= 0) break;
      const ok = await procesarUno(file, cupo);
      if (ok) cupo -= 1;
    }
  };

  const onInput = (e) => {
    if (e.target.files?.length) procesar(e.target.files);
    if (inputRef.current) inputRef.current.value = '';
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    if (e.dataTransfer.files?.length) procesar(e.dataTransfer.files);
  };

  const quitar = (id) => {
    cola.current = cola.current.filter((x) => x.id !== id); // si todavía esperaba turno, no lo subimos
    setArchivos((list) => {
      const a = list.find((x) => x.id === id);
      if (a?.preview) URL.revokeObjectURL(a.preview);
      return list.filter((x) => x.id !== id);
    });
  };

  // En la grilla, la X que se tocó desaparece con su foto. Si tenía el foco, el
  // foco caería al <body> y quien navega con teclado vuelve al principio de la
  // página: lo pasamos a la X de la foto que ocupa ese lugar (o a la anterior,
  // o al casillero de "Sumar" si no quedó ninguna).
  const quitarDeGrilla = (id, e) => {
    const teniaFoco = e.currentTarget === document.activeElement;
    const idx = archivos.findIndex((x) => x.id === id);
    quitar(id);
    if (!teniaFoco) return;
    setTimeout(() => {
      const xs = grillaRef.current?.querySelectorAll('[data-quitar]') ?? [];
      (xs[idx] || xs[idx - 1] || grillaRef.current?.querySelector('[data-sumar]'))?.focus();
    }, 0);
  };

  // Handle imperativo para el padre (ver `apiRef` en el docblock).
  useEffect(() => {
    if (!apiRef) return undefined;
    apiRef.current = { quitar };
    return () => {
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiRef]);

  const lleno = archivos.length >= max;
  const enGrilla = vista === 'polaroid' && archivos.length > 0;
  const quedan = max - archivos.length;
  const conDropzone = !bloqueo && !lleno && !enGrilla;

  // `flex-col` solo mientras se ve el dropzone, que es lo único que crece: en
  // flex los márgenes no colapsan, y sin dropzone el `mb-3` de la descripción
  // y el `mt-3` de la grilla sumarían 24 px en vez de los 12 de siempre.
  const claseEstirar = estirar ? `lg:h-full ${conDropzone ? 'lg:flex lg:flex-col' : ''}` : '';

  return (
    <section className={`card-glass p-5 ${claseEstirar}`}>
      <div className="flex items-baseline gap-2 mb-1">
        {paso != null && (
          <span className="grid place-items-center w-6 h-6 rounded-full bg-brand-fuchsia/20 text-brand-fuchsia text-xs font-bold shrink-0">
            {paso}
          </span>
        )}
        <h2 className="font-display font-extrabold text-lg">{titulo}</h2>
        <span className="text-xs text-white/40 ml-auto">{archivos.length}/{max}</span>
      </div>
      <p className={`text-white/50 text-sm mb-3 ${paso != null ? 'ml-8' : ''}`}>
        {/* La lista de formatos sale de `formatos` —la MISMA constante contra la
            que valida `onFiles`— y no escrita a mano. Antes decía "PNG, JPG o
            PDF" fijo: en /personalizados el validador aceptaba además SVG y AI
            (el texto le negaba al cliente un formato que sí entraba), y en las
            páginas que restringen `formatos`, como las fotos Polaroid, prometía
            un PDF que se iba a rechazar. */}
        {descripcion ?? (
          <>
            {formatosLegibles(formatos)}, hasta {ARCHIVO.pesoMaximoMB} MB cada uno. Podés sumar hasta {max}{' '}
            {sustantivo}.
          </>
        )}
      </p>

      {bloqueo && (
        <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-6 text-center text-sm text-white/50">
          {bloqueo}
        </div>
      )}

      {/* Con la grilla armada, el dropzone grande se va y lo reemplaza el
          casillero de "Sumar" al final de la grilla: arriba solo empujaba las
          fotos media pantalla hacia abajo en el celular. */}
      {conDropzone && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed cursor-pointer px-4 py-6 text-center transition-colors ${
            estirar ? 'lg:flex-1' : ''
          } ${
            drag ? 'border-brand-fuchsia bg-brand-fuchsia/10' : 'border-white/15 hover:border-white/30 bg-white/[0.02]'
          }`}
        >
          <div className="text-3xl">🖼️</div>
          <div className="text-sm font-semibold">Arrastrá tus archivos o tocá para elegirlos</div>
          <div className="text-xs text-white/40">
            {uploadEnabled
              ? 'Se suben con tu pedido. Las fotos pesadas se optimizan solas para que la subida no tarde.'
              : 'Opcional: también podés mandarlos por WhatsApp después de pagar.'}
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={formatos.map((f) => '.' + f).join(',')}
            onChange={onInput}
            className="hidden"
          />
        </label>
      )}

      {enGrilla && (
        <>
          {/* 3 columnas en 375 px dan Polaroid de ~90 px: se reconoce la foto y
              entran las 10 de un pack en 4 filas. En escritorio la subida ocupa
              media ficha (ver FixedProductPage), así que en `lg` vuelve a 4
              columnas y recién en `xl` pasa a 5: siempre entre ~95 y ~135 px.
              Sin scroll propio a propósito:
              un scroll adentro de otro en el celular atrapa el pulgar.
              `data-clarity-mask`: Clarity graba la página y las fotos del cliente
              no tienen por qué quedar en una grabación (igual que en ZonaSubida). */}
          <ul
            ref={grillaRef}
            aria-label={`${sustantivo} cargadas`}
            data-clarity-mask="true"
            className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-4 xl:grid-cols-5"
          >
            {archivos.map((a, i) => (
              <TarjetaPolaroid key={a.id} a={a} n={i + 1} subidaActiva={uploadEnabled} onQuitar={quitarDeGrilla} />
            ))}
            {!bloqueo && !lleno && (
              <li className="relative">
                <button
                  type="button"
                  data-sumar
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={onDrop}
                  className="group relative block w-full rounded-[3px] focus-visible:outline-none"
                >
                  {/* Caja fantasma con las medidas exactas de una Polaroid: es
                      lo que le da al casillero la misma altura que las fotos
                      aunque caiga solo en una fila nueva. */}
                  <span className={`block ${POLAROID_MARCO}`} aria-hidden="true">
                    <span className={`block ${POLAROID_VENTANA}`} />
                    <span className={`block ${POLAROID_PIE}`} />
                  </span>
                  <span
                    className={`absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-[3px] border-2 border-dashed px-2 text-center transition-colors group-focus-visible:border-brand-fuchsia ${
                      drag ? 'border-brand-fuchsia bg-brand-fuchsia/10' : 'border-white/20 bg-white/[0.03] group-hover:border-white/40'
                    }`}
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-xl leading-none" aria-hidden="true">
                      +
                    </span>
                    <span className="text-xs font-semibold leading-tight">Sumar {sustantivo}</span>
                    <span className="text-[11px] leading-tight text-white/50">
                      {quedan === 1 ? 'Queda 1' : `Quedan ${quedan}`}
                    </span>
                  </span>
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept={formatos.map((f) => '.' + f).join(',')}
                  onChange={onInput}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="sr-only"
                />
              </li>
            )}
          </ul>

          {/* Lo que en la lista iba dentro de cada fila (y la hacía crecer):
              el aviso de resolución y el error de subida, con el número de la
              Polaroid para ubicarla. El error manda sobre el aviso. */}
          {archivos.some((a) => a.aviso || a.error) && (
            <ul className="mt-3 space-y-1 text-[11px] leading-snug">
              {archivos
                .map((a, i) => ({ a, n: i + 1 }))
                .filter(({ a }) => a.aviso || a.error)
                .map(({ a, n }) => (
                  <li key={a.id} className={a.error ? 'text-brand-pink' : 'text-brand-yellow'}>
                    {a.error ? `Foto ${n}: ${a.error}` : `⚠️ Foto ${n}: ${a.aviso}`}
                  </li>
                ))}
            </ul>
          )}
        </>
      )}

      {archivos.length > 0 && !enGrilla && (
        <ul
          className={`mt-3 space-y-2 ${archivos.length > 8 ? 'max-h-[26rem] overflow-y-auto pr-1' : ''}`}
        >
          {archivos.map((a) => (
            <li key={a.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex items-center gap-3">
                {a.preview ? (
                  <img src={a.preview} alt={a.nombre} loading="lazy" className="w-12 h-12 rounded-xl object-contain bg-black/20 shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-black/20 grid place-items-center text-2xl shrink-0">📄</div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">{a.nombre}</div>
                  <div className="text-xs text-white/45">
                    {a.pesoMB} MB{a.width ? ` · ${a.width}×${a.height} px` : ''}
                    {a.optimizado && <span className="text-white/40"> · optimizado de {a.pesoOriginalMB} MB</span>}
                    {a.url && <span className="text-emerald-400"> · subido ✓</span>}
                    {a.uploading && <span className="text-white/50"> · subiendo {a.progress}%</span>}
                    {uploadEnabled && !a.uploading && !a.url && !a.error && (
                      <span className="text-white/40"> · en cola</span>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => quitar(a.id)} className="btn-ghost text-xs shrink-0">
                  Quitar
                </button>
              </div>
              {a.uploading && (
                <div className="mt-2 h-1 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-brand-fuchsia transition-all" style={{ width: `${a.progress}%` }} />
                </div>
              )}
              {a.aviso && <div className="mt-1.5 text-[11px] text-brand-yellow">⚠️ {a.aviso}</div>}
              {a.error && <div className="mt-1.5 text-[11px] text-brand-pink">{a.error}</div>}
            </li>
          ))}
        </ul>
      )}

      {errorGlobal && <div className="mt-2 text-sm text-brand-pink">{errorGlobal}</div>}
    </section>
  );
}
