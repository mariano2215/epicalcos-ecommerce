/**
 * La línea de corte de una calco: el borde de su silueta como un `path` de SVG.
 *
 * Recorre el contorno de la mancha más grande de la transparencia (Moore) y lo
 * suaviza. Es para MOSTRAR por dónde pasa el corte en el simulador y en las
 * demos; el corte real lo define el taller sobre el archivo original.
 */

/** Contorno cerrado de la mancha más grande, en celdas de la grilla. Puro. */
export function trazarContorno({ lado, datos }, umbral = 40) {
  const lleno = (x, y) => x >= 0 && y >= 0 && x < lado && y < lado && datos[y * lado + x] >= umbral;
  // La mancha más grande: una calco puede traer estrellitas sueltas alrededor.
  const visto = new Uint8Array(lado * lado);
  let mejor = null;
  for (let i = 0; i < datos.length; i++) {
    if (visto[i] || datos[i] < umbral) continue;
    const cola = [i];
    visto[i] = 1;
    let n = 0;
    while (cola.length) {
      const c = cola.pop();
      n++;
      const x = c % lado;
      const y = (c - x) / lado;
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!lleno(a, b) || visto[b * lado + a]) continue;
        visto[b * lado + a] = 1;
        cola.push(b * lado + a);
      }
    }
    // `i` es la primera celda en orden de lectura: siempre está en el borde.
    if (!mejor || n > mejor.n) mejor = { n, x: i % lado, y: Math.floor(i / lado) };
  }
  if (!mejor || mejor.n < 4) return [];

  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts = [];
  let { x, y } = mejor;
  let dir = 6;
  const tope = lado * lado;
  do {
    pts.push([x + 0.5, y + 0.5]);
    let ok = false;
    for (let k = 0; k < 8; k++) {
      const d = (dir + 6 + k) % 8; // arranca mirando a la izquierda de donde vino
      if (lleno(x + DIRS[d][0], y + DIRS[d][1])) {
        x += DIRS[d][0];
        y += DIRS[d][1];
        dir = d;
        ok = true;
        break;
      }
    }
    if (!ok) break;
  } while ((x !== mejor.x || y !== mejor.y) && pts.length < tope);
  return pts;
}

/** Puntos → `path` cerrado y suave en un viewBox de 100 × 100. Puro. */
export function aPath(pts, lado) {
  if (pts.length < 8) return '';
  const n = pts.length;
  const paso = Math.max(1, Math.round(n / 90));
  const k = 100 / lado;
  const s = [];
  for (let i = 0; i < n; i += paso) {
    let sx = 0;
    let sy = 0;
    for (let j = -2; j <= 2; j++) {
      const p = pts[(i + j + n) % n];
      sx += p[0];
      sy += p[1];
    }
    s.push([(sx / 5) * k, (sy / 5) * k]);
  }
  const medio = (a, b) => [((a[0] + b[0]) / 2).toFixed(1), ((a[1] + b[1]) / 2).toFixed(1)];
  let d = `M${medio(s[s.length - 1], s[0]).join(' ')}`;
  for (let i = 0; i < s.length; i++) {
    d += `Q${s[i][0].toFixed(1)} ${s[i][1].toFixed(1)} ${medio(s[i], s[(i + 1) % s.length]).join(' ')}`;
  }
  return `${d}Z`;
}
