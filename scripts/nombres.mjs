#!/usr/bin/env node
/**
 * nombres.mjs — registro de nombres de los diseños (spec 048, design §7).
 *
 * scripts/data/nombres.json es la fuente de verdad: los manifests de
 * public/data se REGENERAN desde acá (build-catalog.mjs), así que un nombre
 * escrito a mano en un manifest se pierde en la próxima corrida. Es el mismo
 * accidente que casi le pasa a los SKUs.
 *
 *   node scripts/nombres.mjs importar <csv> [--forzar anime/20,anime/22]
 *   node scripts/nombres.mjs agregar <json>        {"anime/119": "Nombre"}
 *   node scripts/nombres.mjs muestra [--categoria x]
 *   node scripts/nombres.mjs corregir <clave> "<nombre>"   (o --lote <json>)
 *   node scripts/nombres.mjs aprobar [--errores <json>]    {"anime": 1}
 *   node scripts/nombres.mjs rechazar <clave>
 *   node scripts/nombres.mjs informe
 *
 * Con --dry no escribe nada. Sin red ni credenciales.
 *
 * Solo lo `aprobado` llega al sitio y al feed. Después de aprobar o corregir hay
 * que correr build-catalog.mjs y build-meta-feed.mjs.
 */
import { readFileSync, writeFileSync, renameSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { categoryName } from '../frontend/src/data/categories.js';
import { numDeArchivo, slugDiseno } from '../frontend/src/lib/nombreDiseno.js';
import { STOPWORDS, USOS } from '../frontend/src/lib/buscarDisenos.js';
import { norm } from '../frontend/src/lib/searchCatalog.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REGISTRO = join(__dirname, 'data', 'nombres.json');
const SINONIMOS = join(__dirname, 'data', 'sinonimos.json');
const PUBLIC = join(__dirname, '..', 'frontend', 'public');

export const LARGO_NOMBRE = 50;
export const LARGO_ALT = 125;
export const MAX_TAGS = 8;
/** Palabras que tienen todos: no distinguen nada. */
export const PALABRAS_VACIAS = /\b(calcos?|stickers?|calcoman[ií]as?|dise[nñ]os?)\b/i;
/** Lo que la marca no dice (guía de copy). */
export const PROHIBIDAS = /archivo perfecto|prueba de impresi[oó]n|pr[oó]ximamente/i;
/** RF-G4: una categoría con más errores que esto se revisa entera. */
export const TOPE_ERRORES = 0.05;

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const opcion = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
const leerJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const hoy = () => new Date().toISOString().slice(0, 10);

function salir(msg) {
  console.error(`[nombres] ✗ ${msg}`);
  process.exit(1);
}

// ── Reglas de derivación (puras) ─────────────────────────────────────────────

/** Texto listo para comparar por palabra entera: " goku nino silueta ". */
const plano = (s) => ` ${norm(s).replace(/['’]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim()} `;

const tokens = (s) => plano(s).trim().split(' ');

export function derivar(nombre, cat, sin) {
  const texto = plano(nombre);
  const regla = sin.categorias[cat] || { marca: true, tags: [norm(categoryName(cat))] };
  const tags = [];
  const sumar = (t) => {
    const limpio = norm(t);
    // Ni las palabras que tienen todos ni los usos: "termo" no describe el dibujo.
    if (tokens(limpio).every((w) => STOPWORDS.has(w) || USOS.has(w))) return;
    if (!tags.includes(limpio) && tags.length < MAX_TAGS) tags.push(limpio);
  };
  // Primero lo que describe a ESTE diseño: con el tope de 8, lo específico gana.
  for (const [termino, suma] of Object.entries(sin.terminos)) {
    if (texto.includes(plano(termino))) suma.forEach(sumar);
  }
  const palabras = tokens(nombre);
  if (palabras.length > 2 && palabras.some((w) => sin.frase.includes(w))) sumar('frase');
  const deCategoria = regla.tags.filter((t) => !tags.includes(t)).slice(0, MAX_TAGS);
  // Los de la categoría entran siempre, aunque haya que sacar un sinónimo.
  while (tags.length + deCategoria.length > MAX_TAGS && tags.length) tags.pop();
  deCategoria.forEach(sumar);

  const categoria = categoryName(cat);
  const alt = texto.includes(plano(categoria))
    ? `Calco de ${nombre}`
    : `Calco de ${nombre}, categoría ${categoria}`;
  const marca = regla.marca || sin.marcas.some((m) => texto.includes(plano(m)));
  return { tags, alt, marca };
}

export function validar({ nombre, alt, tags }) {
  const p = [];
  if (!nombre?.trim() || nombre.length > LARGO_NOMBRE) p.push('largo');
  if (PALABRAS_VACIAS.test(nombre) || /\s#\d+$/.test(nombre)) p.push('palabra');
  if ([nombre, alt, ...(tags || [])].some((t) => PROHIBIDAS.test(t))) p.push('copy');
  if (!slugDiseno(nombre)) p.push('slug');
  if ((alt || '').length > LARGO_ALT || !tags?.length || tags.length > MAX_TAGS) p.push('derivado');
  return p;
}

// ── Lectura y escritura ──────────────────────────────────────────────────────

function leerRegistro() {
  if (existsSync(REGISTRO)) return leerJson(REGISTRO);
  return {
    _meta: {
      version: 1,
      descripcion:
        'Nombres de diseño. Clave = "<cat>/<num>" (la de skus.json). Fuente de verdad: los manifests se regeneran desde acá. Solo lo aprobado se publica.',
      generadoPor: 'scripts/nombres.mjs'
    },
    disenos: {}
  };
}

const porClave = (a, b) => {
  const [ca, na] = a.split('/');
  const [cb, nb] = b.split('/');
  return ca === cb ? Number(na) - Number(nb) : ca < cb ? -1 : 1;
};

function guardar(reg) {
  reg._meta.actualizado = hoy();
  // Una entrada por renglón: el diff de git muestra qué nombre cambió.
  const filas = Object.keys(reg.disenos)
    .sort(porClave)
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(reg.disenos[k])}`);
  const texto = `{\n "_meta": ${JSON.stringify(reg._meta)},\n "disenos": {\n${filas.join(',\n')}\n }\n}\n`;
  JSON.parse(texto);
  if (DRY) return console.log('[nombres] --dry: no se escribió nada');
  // Temporal + rename: un corte a mitad de camino no deja un JSON roto.
  writeFileSync(`${REGISTRO}.tmp`, texto);
  renameSync(`${REGISTRO}.tmp`, REGISTRO);
}

/** Todas las imágenes publicadas, como claves. */
function clavesPublicadas() {
  const base = join(PUBLIC, 'stickers');
  return readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(join(base, d.name))
        .map(numDeArchivo)
        .filter(Boolean)
        .map((n) => `${d.name}/${n}`)
    );
}

/** CSV con comillas y saltos de línea adentro de un campo. */
function leerCsv(ruta) {
  const s = readFileSync(ruta, 'utf8').replace(/^\ufeff/, '');
  const filas = [[]];
  let campo = '';
  let citado = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (citado) {
      if (c === '"' && s[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') citado = false;
      else campo += c;
    } else if (c === '"') citado = true;
    else if (c === ',') { filas.at(-1).push(campo); campo = ''; }
    else if (c === '\n') { filas.at(-1).push(campo); campo = ''; filas.push([]); }
    else if (c !== '\r') campo += c;
  }
  if (campo || filas.at(-1).length) filas.at(-1).push(campo);
  const [cab, ...resto] = filas.filter((f) => f.length > 1);
  return resto.map((f) => Object.fromEntries(cab.map((h, i) => [h, f[i] ?? ''])));
}

/**
 * Saca el " #N" final y exige que sea el de la clave. Una fila corrida le
 * pondría a cada diseño el nombre del de al lado, y a simple vista no se nota.
 */
function sinNumero(clave, nombre) {
  const m = nombre.match(/^(.*?)\s+#(\d+)$/s);
  if (!m) return nombre.trim();
  if (m[2] !== clave.split('/')[1]) salir(`${clave}: el nombre dice #${m[2]} ("${nombre}"). Hay una fila corrida.`);
  return m[1].trim();
}

function entrada(nombre, clave, sin, extra = {}) {
  const e = { estado: 'propuesto', nombre, ...derivar(nombre, clave.split('/')[0], sin), revisar: false, propuesto: hoy(), corregido: false, ...extra };
  const problemas = validar(e);
  if (problemas.length) e.problemas = problemas;
  return e;
}

/** Las copias toman el nombre del original; tags y alt son los de su categoría. */
function sincronizarCopias(reg, sin) {
  const dup = leerJson(join(PUBLIC, 'data', 'duplicados.json'));
  const clave = (u) => `${u.split('/')[2]}/${numDeArchivo(u.split('/')[3])}`;
  for (const [copia, original] of Object.entries(dup)) {
    const o = reg.disenos[clave(original)];
    const c = reg.disenos[clave(copia)];
    if (!o || !c) continue;
    if (c.nombre !== o.nombre) {
      reg.disenos[clave(copia)] = { ...entrada(o.nombre, clave(copia), sin), estado: c.estado, revisar: o.revisar };
    }
    reg.disenos[clave(copia)].copiaDe = clave(original);
  }
}

// ── Comandos ─────────────────────────────────────────────────────────────────

function importar(ruta) {
  const reg = leerRegistro();
  const sin = leerJson(SINONIMOS);
  const forzar = new Set((opcion('--forzar') || '').split(',').filter(Boolean));
  const filas = leerCsv(ruta);
  const enCsv = new Set(filas.map((f) => f.clave));
  const publicadas = new Set(clavesPublicadas());
  const faltan = [...publicadas].filter((k) => !enCsv.has(k));
  const sobran = [...enCsv].filter((k) => !publicadas.has(k));
  if (enCsv.size !== filas.length) salir('el CSV tiene claves repetidas');
  if (faltan.length || sobran.length) {
    salir(`el CSV no coincide con las imágenes. Faltan: ${faltan.slice(0, 10).join(', ') || '—'}. Sobran: ${sobran.slice(0, 10).join(', ') || '—'}`);
  }
  let nuevas = 0;
  for (const f of filas) {
    const nombre = sinNumero(f.clave, f.nombre);
    const previa = reg.disenos[f.clave];
    // RF-G6: reimportar nunca pisa una decisión ya tomada.
    if (previa && (previa.estado !== 'propuesto' || previa.corregido) && !forzar.has(f.clave)) continue;
    reg.disenos[f.clave] = entrada(nombre, f.clave, sin, { revisar: f.revisar === 'SI' });
    nuevas++;
  }
  sincronizarCopias(reg, sin);
  guardar(reg);
  console.log(`[nombres] ${nuevas} importados · ${filas.length - nuevas} sin tocar`);
}

function agregar(ruta) {
  const reg = leerRegistro();
  const sin = leerJson(SINONIMOS);
  const publicadas = new Set(clavesPublicadas());
  for (const [clave, crudo] of Object.entries(leerJson(ruta))) {
    if (!publicadas.has(clave)) salir(`${clave}: no hay imagen con esa clave`);
    if (reg.disenos[clave]?.estado === 'aprobado') {
      console.warn(`[nombres] ${clave} ya tiene nombre aprobado ("${reg.disenos[clave].nombre}"): no se toca. Para cambiarlo, corregir.`);
      continue;
    }
    reg.disenos[clave] = entrada(sinNumero(clave, crudo), clave, sin);
    console.log(`[nombres] + ${clave} → ${reg.disenos[clave].nombre}`);
  }
  sincronizarCopias(reg, sin);
  guardar(reg);
}

function corregir(clave, nombre) {
  const reg = leerRegistro();
  const sin = leerJson(SINONIMOS);
  const lote = opcion('--lote') ? leerJson(opcion('--lote')) : { [clave]: nombre };
  for (const [k, n] of Object.entries(lote)) {
    const previa = reg.disenos[k];
    if (!previa) salir(`${k} no está en el registro`);
    const e = entrada(sinNumero(k, n), k, sin);
    if (e.problemas) salir(`${k} "${n}": ${e.problemas.join(', ')}`);
    reg.disenos[k] = { ...e, estado: previa.estado, propuesto: previa.propuesto, revisado: hoy(), corregido: true };
  }
  sincronizarCopias(reg, sin);
  guardar(reg);
  console.log(`[nombres] ${Object.keys(lote).length} corregidos. Falta correr renombrar-stickers, build-redes, build-duplicados, build-catalog, build-portadas y build-meta-feed.`);
}

/** RF-G3. Semilla fija: la misma lista en cada corrida, o no se podría auditar. */
export function armarMuestra(disenos, categoria) {
  const porCat = {};
  for (const [k, d] of Object.entries(disenos)) (porCat[k.split('/')[0]] ||= []).push([k, d]);
  if (categoria) return (porCat[categoria] || []).map(([k]) => k);
  let s = 48;
  const azar = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out = [];
  for (const cat of Object.keys(porCat).sort()) {
    const obligados = porCat[cat].filter(([, d]) => d.revisar || d.problemas).map(([k]) => k);
    const resto = porCat[cat].filter(([, d]) => !d.revisar && !d.problemas).map(([k]) => k);
    const n = Math.min(resto.length, Math.max(5, Math.ceil(resto.length * 0.1)));
    for (let i = 0; i < n; i++) out.push(...resto.splice(Math.floor(azar() * resto.length), 1));
    out.push(...obligados);
  }
  return out;
}

function muestra() {
  const reg = leerRegistro();
  for (const k of armarMuestra(reg.disenos, opcion('--categoria'))) {
    console.log([k, reg.disenos[k].nombre, reg.disenos[k].revisar ? 'REVISAR' : ''].join('\t'));
  }
}

/**
 * `--errores` es el resultado de la muestra: { categoria: cantidad de errores }.
 * `"entera"` como valor significa que la categoría ya se revisó completa.
 */
function aprobar() {
  const reg = leerRegistro();
  const errores = opcion('--errores') ? leerJson(opcion('--errores')) : {};
  const tam = {};
  for (const k of armarMuestra(reg.disenos)) {
    if (!reg.disenos[k].revisar) tam[k.split('/')[0]] = (tam[k.split('/')[0]] || 0) + 1;
  }
  const mal = Object.entries(errores).filter(([c, n]) => n !== 'entera' && n / (tam[c] || 1) > TOPE_ERRORES);
  if (mal.length) {
    salir(`más de 5 % de errores en la muestra: ${mal.map(([c, n]) => `${c} (${n}/${tam[c]})`).join(', ')}. Revisá la categoría entera y pasala como "entera".`);
  }
  let n = 0;
  const trabados = [];
  for (const [k, d] of Object.entries(reg.disenos)) {
    if (d.estado !== 'propuesto') continue;
    if (d.problemas) { trabados.push(`${k} "${d.nombre}": ${d.problemas.join(', ')}`); continue; }
    d.estado = 'aprobado';
    d.revisado = hoy();
    n++;
  }
  reg._meta.muestra = { fecha: hoy(), diseños: tam, errores };
  guardar(reg);
  console.log(`[nombres] ${n} aprobados`);
  if (trabados.length) console.log(`[nombres] ⚠️ ${trabados.length} con problemas, siguen propuestos:\n  ${trabados.join('\n  ')}`);
}

function rechazar(clave) {
  const reg = leerRegistro();
  if (!reg.disenos[clave]) salir(`${clave} no está en el registro`);
  reg.disenos[clave].estado = 'rechazado';
  guardar(reg);
}

function informe() {
  const { disenos, _meta } = leerRegistro();
  const lista = Object.entries(disenos);
  const cuenta = (f) => lista.filter(([, d]) => f(d)).length;
  const cats = new Set(lista.map(([k]) => k.split('/')[0]));
  const sinNombre = clavesPublicadas().filter((k) => !disenos[k]);
  console.log(`${lista.length} diseños en ${cats.size} categorías`);
  for (const e of ['propuesto', 'aprobado', 'rechazado']) console.log(`  ${e}: ${cuenta((d) => d.estado === e)}`);
  console.log(`  corregidos: ${cuenta((d) => d.corregido)} · copias: ${cuenta((d) => d.copiaDe)} · con marca de un tercero: ${cuenta((d) => d.marca)}`);
  console.log(`  con problemas: ${cuenta((d) => d.problemas)} · sin identificar (revisar): ${cuenta((d) => d.revisar)}`);
  console.log(`  imágenes sin entrada: ${sinNombre.length} ${sinNombre.slice(0, 10).join(', ')}`);
  if (_meta.muestra) {
    const m = _meta.muestra;
    const tot = Object.values(m.diseños).reduce((a, b) => a + b, 0);
    console.log(`  muestra del ${m.fecha}: ${tot} diseños · errores por categoría: ${JSON.stringify(m.errores)}`);
  }
}

// Solo si se lo invoca directo: el test importa las funciones de arriba.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, a, b] = argv.filter((x) => x !== '--dry');
  const cmds = { importar: () => importar(a), agregar: () => agregar(a), muestra, corregir: () => corregir(a, b), aprobar, rechazar: () => rechazar(a), informe };
  if (!cmds[cmd]) salir(`uso: node scripts/nombres.mjs ${Object.keys(cmds).join('|')} … (ver el encabezado del archivo)`);
  cmds[cmd]();
}
