#!/usr/bin/env node
/**
 * build-instagram.mjs — prepara las miniaturas de los posteos que se ven en
 * components/contacto/CardInstagram.jsx (spec 012).
 *
 * POR QUÉ EXISTE: la grilla de /contacto son archivos del propio sitio, no un
 * feed. La spec descartó las tres alternativas "automáticas" (embed oficial,
 * API de Meta, widget de terceros) porque todas compran "se actualiza solo" con
 * kilobytes, cookies de terceros o un token que vence cada 60 días. Ver
 * specs/012-contacto-formulario-y-canales/design.md §11.
 *
 * DE DÓNDE SALE LA IMAGEN: de la página `/embed/` del posteo, que trae en el
 * `srcset` la foto ENTERA hasta su resolución original (1254 px el cuadrado,
 * 1403×1753 los 4:5).
 *
 * ⚠️ NO USAR EL `og:image`. Es lo que usaba este script hasta el 19/12/2026 y
 * fue el defecto: es un recorte al centro y con zoom (pensado para la grilla
 * del perfil, que hoy es 3:4), a 640 px. En la card se veía "ANTES / DESPUÉ"
 * cortado y el mate con un "EL" suelto abajo — tres posteos rotos en vez de
 * tres posteos. Tampoco se puede pedir el original tocando la URL del og:image:
 * la firma del CDN cubre el parámetro `stp` y devuelve un 403 (probado el
 * 25/8/2026). Si el embed deja de servir, el script falla a propósito en vez
 * de volver en silencio al recorte.
 *
 * Si algún día se quiere otro encuadre, poné el archivo a mano en SRC_LOCAL con
 * el nombre del posteo (<id>.jpg) y el script lo usa en lugar de bajarlo.
 *
 * ⚠️ EL `alt` SE ESCRIBE A MANO, acá abajo. Instagram ya no sirve
 * `og:description` a un cliente sin sesión, y la bajada de un posteo tampoco
 * sería un buen texto alternativo. Sin esto son tres imágenes mudas para un
 * lector de pantalla.
 *
 * Salida: frontend/public/images/instagram/<id>.webp de 1080×1080 — el tamaño
 * nativo de un posteo de Instagram, pedido así por Mariano — + reescribe
 * frontend/src/data/instagram.js, que es lo que consume el componente. Pesan
 * 33–70 KB cada una y la card las carga en `lazy`, al final de la página.
 *
 * Uso:  node scripts/build-instagram.mjs
 * Requiere `magick` y `cwebp` — los mismos que build-marcas.mjs.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const OUT_IMG = join(ROOT, 'frontend', 'public', 'images', 'instagram');
const OUT_DATA = join(ROOT, 'frontend', 'src', 'data', 'instagram.js');
/** Carpeta opcional para pisar una miniatura con un encuadre propio. */
const SRC_LOCAL = process.env.INSTAGRAM_SRC || join(ROOT, '..', 'Instagram EPICALCOS');

/** Lado del archivo final: el de un posteo de Instagram. */
const LADO = 1080;
/** Calidad de cwebp. 80 es el punto donde una foto deja de mejorar a simple vista. */
const CALIDAD = 80;

/**
 * LOS POSTEOS. Para cambiar la grilla: cambiá esta tabla y corré el script.
 * El orden de acá es el orden en que se ven.
 */
const POSTS = [
  {
    id: 'Db_1H4ZRmgX',
    permalink: 'https://www.instagram.com/p/Db_1H4ZRmgX/',
    alt: 'Mate de calabaza con bombilla y el logo de EPICALCOS pegado al frente'
  },
  {
    id: 'DaTgGq3xNBQ',
    permalink: 'https://www.instagram.com/p/DaTgGq3xNBQ/',
    alt: 'Antes y después de un termo: liso a la izquierda, cubierto de calcos de montañas, Messi y frases a la derecha'
  },
  {
    id: 'DcHcd6NRUzw',
    permalink: 'https://www.instagram.com/p/DcHcd6NRUzw/',
    alt: 'Posteo "Mis dos moods" con dos monigotes dibujados y un termo negro decorado con calcos'
  }
];

const UA = 'facebookexternalhit/1.1';

/**
 * La foto entera, en la resolución más grande que ofrece el embed del posteo.
 * En un carrusel es la primera foto, que es la que se ve en el perfil.
 */
async function imagenOriginal(permalink) {
  const embed = permalink.replace(/\/?$/, '/') + 'embed/';
  const res = await fetch(embed, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${embed} respondió ${res.status}`);
  const html = await res.text();
  const tag = html.match(/<img[^>]*EmbeddedMediaImage[^>]*>/)?.[0];
  const srcset = tag?.match(/srcset="([^"]+)"/)?.[1];
  if (!srcset) throw new Error(`sin imagen en ${embed} (¿el posteo es público? ¿es un reel?)`);
  // Las URL del CDN llevan comas escapadas como %2C, así que se parte solo en
  // las comas que preceden a un "https".
  const candidatos = srcset
    .replace(/&amp;/g, '&')
    .split(/,(?=https)/)
    .map((s) => {
      const [url, ancho] = s.trim().split(/\s+/);
      return { url, ancho: parseInt(ancho, 10) || 0 };
    })
    .sort((a, b) => b.ancho - a.ancho);
  return candidatos[0].url;
}

/** Ancho y alto de un archivo, según ImageMagick. */
function medidas(archivo) {
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', `${archivo}[0]`])
    .toString()
    .trim()
    .split(' ')
    .map(Number);
  return { w, h };
}

/** Color promedio de la esquina superior izquierda: el fondo del posteo. */
function colorDeFondo(archivo) {
  return execFileSync('magick', [
    archivo,
    '-crop', '12x12+0+0', '+repage',
    '-resize', '1x1!',
    '-format', '%[pixel:p{0,0}]',
    'info:'
  ]).toString().trim();
}

const tmp = join(tmpdir(), `epicalcos-ig-${Date.now()}`);
mkdirSync(tmp, { recursive: true });
mkdirSync(OUT_IMG, { recursive: true });

// Se limpia la carpeta antes: si mañana la grilla baja de 3 a 2 posteos, el
// tercero no puede quedar suelto en /public sirviéndose a nadie.
for (const f of readdirSync(OUT_IMG)) {
  if (f.endsWith('.webp')) rmSync(join(OUT_IMG, f));
}

let fallos = 0;

for (const post of POSTS) {
  const destino = join(OUT_IMG, `${post.id}.webp`);
  const local = join(SRC_LOCAL, `${post.id}.jpg`);
  const crudo = join(tmp, `${post.id}.jpg`);

  try {
    if (existsSync(local)) {
      console.log(`· ${post.id}: usando el archivo local de ${SRC_LOCAL}`);
      execFileSync('magick', [local, crudo]);
    } else {
      const url = await imagenOriginal(post.permalink);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`la imagen respondió ${res.status}`);
      writeFileSync(crudo, Buffer.from(await res.arrayBuffer()));
    }

    // ⚠️ EL POSTEO ENTERO, NUNCA RECORTADO. Un posteo de 4:5 recortado al
    // cuadrado pierde el título de arriba o el logo de abajo, y son placas con
    // texto: cortadas se ven rotas. Así que el que no es cuadrado entra entero
    // y se completa a los costados con su propio color de fondo. Funciona
    // porque los posteos de la marca son placas de fondo liso; una foto que
    // llegue al borde mostraría dos franjas — para esa, un archivo cuadrado a
    // mano en SRC_LOCAL.
    const { w, h } = medidas(crudo);
    const ajuste =
      Math.abs(w - h) <= 2
        ? ['-resize', `${LADO}x${LADO}^`, '-gravity', 'center', '-extent', `${LADO}x${LADO}`]
        : [
            '-resize', `${LADO}x${LADO}`,
            '-background', colorDeFondo(crudo),
            '-gravity', 'center',
            '-extent', `${LADO}x${LADO}`
          ];
    execFileSync('magick', [crudo, '-auto-orient', ...ajuste, join(tmp, `${post.id}-cuadrado.png`)]);
    execFileSync('cwebp', [
      '-q', String(CALIDAD),
      '-quiet',
      join(tmp, `${post.id}-cuadrado.png`),
      '-o', destino
    ]);
    console.log(`✓ ${post.id}.webp`);
  } catch (err) {
    fallos++;
    console.error(`✗ ${post.id}: ${err.message}`);
  }
}

rmSync(tmp, { recursive: true, force: true });

if (fallos) {
  console.error(`\n${fallos} posteo(s) fallaron. NO se reescribe instagram.js para no dejar la grilla con imágenes que no existen.`);
  process.exit(1);
}

const data = `/**
 * Posteos de Instagram que se ven en la card de /contacto.
 *
 * ⚠️ GENERADO por scripts/build-instagram.mjs. No editar a mano: las imágenes
 * de /images/instagram/ salen del mismo script. Para cambiar la grilla, editá
 * la tabla POSTS de allá y corré:
 *     node scripts/build-instagram.mjs
 *
 * \`alt\` es lo único que lee un lector de pantalla, así que describe la foto.
 */
export const instagramPosts = ${JSON.stringify(
  POSTS.map((p) => ({ src: `/images/instagram/${p.id}.webp`, permalink: p.permalink, alt: p.alt })),
  null,
  2
)};
`;
writeFileSync(OUT_DATA, data);
console.log(`\n✓ ${POSTS.length} posteos → ${OUT_DATA}`);
