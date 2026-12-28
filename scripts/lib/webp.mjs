import { readFileSync } from 'node:fs';

/**
 * ¿La imagen trae su propio fondo (foto o dibujo sobre gris) o es un recorte
 * transparente? Se lee de la cabecera del WebP. La tarjeta lo necesita: con fondo
 * va de borde a borde, y un recorte lleva aire alrededor.
 */
export function tieneFondo(ruta) {
  const b = readFileSync(ruta);
  const tipo = b.toString('latin1', 12, 16);
  if (tipo === 'VP8X') return !(b[20] & 0x10);
  if (tipo === 'VP8L') return !(b[24] & 0x10);
  return true; // 'VP8 ': con pérdida y sin canal alfa
}
