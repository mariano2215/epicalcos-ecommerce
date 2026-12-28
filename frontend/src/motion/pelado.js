/**
 * Sticker Peel (efecto 13): el doblez.
 *
 * Una calco despegada es una hoja doblada por una línea. Lo que queda de un
 * lado sigue pegado; lo del otro se ve REFLEJADO en esa línea y del revés. Así
 * que alcanza con tres capas, todas recortadas con la misma imagen:
 *
 *   soporte   lo que había debajo de la parte levantada
 *   (imagen)  la de siempre, recortada en la línea
 *   solapa    la parte levantada, reflejada, pintada como el reverso del vinilo
 *
 * Como la máscara es la propia imagen, siluetas irregulares y transparencias
 * salen bien sin preparar ningún archivo.
 *
 * Arriba, geometría pura (con test). Abajo, las capas.
 */
import { leerAlfa } from './alfa.js';

const UMBRAL = 40;

/** Hasta dónde llega la calco en la dirección `d`: [lo más cerca, lo más lejos], en px de la caja. */
export function alcance(alfa, caja, d) {
  let min = Infinity;
  let max = -Infinity;
  let punta = null;
  if (alfa) {
    const k = caja.lado / alfa.lado;
    for (let y = 0; y < alfa.lado; y++) {
      for (let x = 0; x < alfa.lado; x++) {
        if (alfa.datos[y * alfa.lado + x] < UMBRAL) continue;
        const px = caja.x + (x + 0.5) * k;
        const py = caja.y + (y + 0.5) * k;
        const v = px * d.x + py * d.y;
        if (v < min) min = v;
        if (v > max) {
          max = v;
          punta = { x: px, y: py };
        }
      }
    }
  }
  if (!punta) {
    // Sin alfa legible: la caja entera.
    const x = d.x >= 0 ? caja.x + caja.lado : caja.x;
    const y = d.y >= 0 ? caja.y + caja.lado : caja.y;
    max = x * d.x + y * d.y;
    min = (d.x >= 0 ? caja.x : caja.x + caja.lado) * d.x + (d.y >= 0 ? caja.y : caja.y + caja.lado) * d.y;
    punta = { x, y };
  }
  return { min, max, punta };
}

/** Reflejo respecto de la línea `p·d = f`, como `matrix()` de CSS con origen 0 0. */
export function matrizReflejo(d, f) {
  return [1 - 2 * d.x * d.x, -2 * d.x * d.y, -2 * d.x * d.y, 1 - 2 * d.y * d.y, 2 * f * d.x, 2 * f * d.y];
}

/** El pedazo de la caja `w × h` del lado `p·d >= f` (o `<=` con `lado = -1`), como puntos. */
export function mediaCaja(w, h, d, f, lado = 1) {
  const m = 40; // margen: que el recorte no le coma la sombra a la imagen
  const caja = [
    [-m, -m],
    [w + m, -m],
    [w + m, h + m],
    [-m, h + m]
  ];
  const v = ([x, y]) => (x * d.x + y * d.y - f) * lado;
  const out = [];
  for (let i = 0; i < 4; i++) {
    const a = caja[i];
    const b = caja[(i + 1) % 4];
    const va = v(a);
    const vb = v(b);
    if (va >= 0) out.push(a);
    if (va >= 0 !== vb >= 0) {
      const t = va / (va - vb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const poligono = (pts) =>
  pts.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

/**
 * La línea de doblez para que la punta `t` quede en `c`: es la mediatriz entre
 * las dos. `max` topea cuánto se despega (fracción del largo de la calco).
 */
export function doblezHacia(t, c, alfa, caja, max) {
  let dx = t.x - c.x;
  let dy = t.y - c.y;
  const largo = Math.hypot(dx, dy);
  if (largo < 1) return null;
  const d = { x: dx / largo, y: dy / largo };
  const a = alcance(alfa, caja, d);
  const f = ((t.x + c.x) / 2) * d.x + ((t.y + c.y) / 2) * d.y;
  const tope = a.max - (a.max - a.min) * max;
  return { d, f: Math.max(f, tope), a };
}

/** Gradiente del reverso: sombra en el doblez, brillo en la curva y papel hacia la punta. */
export function reverso(w, h, d, f, s) {
  const largo = Math.abs(w * d.x) + Math.abs(h * d.y);
  const pct = (v) => (((v - (w / 2) * d.x - (h / 2) * d.y) / largo + 0.5) * 100).toFixed(1);
  const ang = ((Math.atan2(d.y, d.x) * 180) / Math.PI + 90).toFixed(1);
  const en = (t) => pct(f + (s - f) * t);
  return `linear-gradient(${ang}deg,#8d8d95 ${en(0)}%,#d9d9e0 ${en(0.12)}%,#ffffff ${en(0.32)}%,#ececf1 ${en(0.6)}%,#d2d2da ${en(1)}%)`;
}

/**
 * Pone el doblez sobre `img`, que tiene que ser `absolute inset-0` +
 * `object-contain` dentro de `host`. No toca la imagen más que para recortarla.
 *
 * @returns {{ punta:{x:number,y:number}, fraccion:(f:number, angulo?:number)=>void, hacia:(x:number,y:number,max:number)=>void, soltar:()=>void }|null}
 */
export function crearPelado(host, img, { soporte = 'rgba(255,255,255,0.12)', angulo = 45 } = {}) {
  const w = host.clientWidth;
  const h = host.clientHeight;
  if (!w || !h || !img?.naturalWidth) return null;
  const pad = parseFloat(getComputedStyle(img).paddingLeft) || 0;
  const lado = Math.min(w, h) - pad * 2;
  const caja = { lado, x: (w - lado) / 2, y: (h - lado) / 2 };
  const alfa = leerAlfa(img);
  const url = `url("${img.currentSrc || img.src}")`;

  const raiz = document.createElement('span');
  raiz.className = 'pelado';
  raiz.setAttribute('aria-hidden', 'true');
  const capa = (clase) => {
    const el = document.createElement('span');
    el.className = clase;
    el.style.padding = `${pad}px`;
    el.style.webkitMaskImage = url;
    el.style.maskImage = url;
    return el;
  };
  const base = capa('pelado__soporte');
  base.style.background = soporte;
  const vuelo = document.createElement('span');
  vuelo.className = 'pelado__vuelo';
  const solapa = capa('pelado__solapa');
  vuelo.append(solapa);
  raiz.append(base, vuelo);
  host.append(raiz);

  const inicial = ((a) => ({ x: Math.cos(a), y: Math.sin(a) }))((angulo * Math.PI) / 180);
  const { punta } = alcance(alfa, caja, inicial);

  const pintar = (d, f, max) => {
    if (max - f < 0.5) {
      img.style.clipPath = '';
      raiz.style.visibility = 'hidden';
      return;
    }
    raiz.style.visibility = '';
    img.style.clipPath = poligono(mediaCaja(w, h, d, f, -1));
    const arriba = poligono(mediaCaja(w, h, d, f, 1));
    base.style.clipPath = arriba;
    solapa.style.clipPath = arriba;
    solapa.style.transform = `matrix(${matrizReflejo(d, f).map((n) => n.toFixed(4)).join(',')})`;
    solapa.style.background = reverso(w, h, d, f, max);
    // La sombra crece con lo que se levanta y cae del lado que sigue pegado.
    const alto = Math.min(18, (max - f) * 0.22);
    vuelo.style.filter = `drop-shadow(${(-d.x * alto * 0.35).toFixed(1)}px ${(alto * 0.5).toFixed(1)}px ${(alto * 0.6 + 1).toFixed(1)}px rgba(0,0,0,.42))`;
  };

  return {
    punta,
    fraccion(fr, ang = angulo) {
      const r = (ang * Math.PI) / 180;
      const d = { x: Math.cos(r), y: Math.sin(r) };
      const a = alcance(alfa, caja, d);
      pintar(d, a.max - (a.max - a.min) * Math.max(0, fr), a.max);
    },
    hacia(x, y, max) {
      const r = doblezHacia(punta, { x, y }, alfa, caja, max);
      if (r) pintar(r.d, r.f, r.a.max);
      else pintar({ x: 1, y: 0 }, 1, 1);
    },
    soltar() {
      img.style.clipPath = '';
      raiz.remove();
    }
  };
}
