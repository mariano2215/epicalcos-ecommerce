#!/usr/bin/env node
/**
 * renombrar-stickers.mjs
 * El archivo de cada diseño lleva su nombre: `anime/22.webp` →
 * `anime/goku-dragon-ball-z-22.webp` (spec 048, enmienda E-1).
 *
 * El número va SIEMPRE al final y no cambia: es la clave del SKU, de los precios
 * y de cómo el taller busca el diseño. Google Imágenes lee el nombre del archivo.
 * Las direcciones viejas (`/stickers/anime/22.webp`: carritos guardados, mails,
 * catálogo de Meta sin recargar) las redirige netlify/functions/ficha.js.
 *
 * Correr DESPUÉS de `nombres.mjs aprobar` o `corregir`, y ANTES de
 * build-duplicados y build-catalog. Correrlo de nuevo no hace nada.
 *
 * Uso: node scripts/renombrar-stickers.mjs [--dry]
 */
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { archivoFicha, numDeArchivo, slugDiseno } from '../frontend/src/lib/nombreDiseno.js';

const AQUI = dirname(fileURLToPath(import.meta.url));
const STICKERS = join(AQUI, '..', 'frontend', 'public', 'stickers');
const DRY = process.argv.includes('--dry');
const { disenos } = JSON.parse(readFileSync(join(AQUI, 'data', 'nombres.json'), 'utf8'));

let cambios = 0;
for (const cat of readdirSync(STICKERS, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const dir = join(STICKERS, cat.name);
  const archivos = readdirSync(dir).filter((f) => f.endsWith('.webp'));
  const nums = archivos.map(numDeArchivo);
  // Dos archivos con el mismo número serían dos dibujos para un solo SKU.
  const repetido = nums.find((n, i) => nums.indexOf(n) !== i);
  if (repetido) {
    console.error(`✗ ${cat.name}: hay dos archivos con el número ${repetido}`);
    process.exit(1);
  }
  for (const f of archivos) {
    const num = numDeArchivo(f);
    const d = disenos[`${cat.name}/${num}`];
    const slug = d?.estado === 'aprobado' ? slugDiseno(d.nombre) : '';
    const nuevo = `${archivoFicha({ id: `${cat.name}-${num}`, slug })}.webp`;
    if (nuevo === f) continue;
    if (existsSync(join(dir, nuevo))) {
      console.error(`✗ ${cat.name}/${nuevo} ya existe`);
      process.exit(1);
    }
    if (!DRY) renameSync(join(dir, f), join(dir, nuevo));
    cambios++;
  }
}
console.log(`[renombrar] ${cambios} archivos${DRY ? ' (--dry: no se tocó nada)' : ''}`);
