import { describe, it, expect } from 'vitest';
import { MOTION, EFECTOS, IDS_EFECTOS, SIN_TRANSICION } from './config.js';
import { calcularNivel, ms, variablesCss } from './estado.js';
import { curva } from './vuelo.js';
import { inclinacion, atraccion } from './puntero.js';
import { matrizReflejo } from './pelado.js';
import { trazarContorno, aPath } from './contorno.js';
import { corrimiento } from './parallax.js';
import { debeAnimar } from './TransicionRutas.jsx';
import { hitoCruzado } from './ProgresoArmado.jsx';
import { momentoDe, MOMENTOS } from './HistoriaScroll.jsx';
import { OBJETOS, SUPERFICIES, acotar, angostar, encuadre, ubicar } from './objetos.jsx';
import { ESCENAS_CONSUMO, ESCENAS_NEGOCIO } from './SeccionVitrina.jsx';

const entre = (v, a, b) => { expect(v).toBeGreaterThanOrEqual(a); expect(v).toBeLessThanOrEqual(b); };

describe('config: los rangos del brief (spec 050)', () => {
  it('duraciones', () => {
    const d = MOTION.duracion;
    entre(d.micro, 120, 200); entre(d.hover, 180, 300); entre(d.boton, 150, 250); entre(d.aparecer, 350, 600);
    entre(d.pagina, 250, 500); entre(d.producto, 500, 900); entre(d.cine, 800, 1500); entre(MOTION.escalonado, 40, 80);
  });
  it('efectos: 13, numerados, y con sus topes', () => {
    expect(IDS_EFECTOS.map((id) => EFECTOS[id].n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    entre(EFECTOS.carrito.ms, 450, 700);
    expect(EFECTOS.tilt.rotX).toBeLessThanOrEqual(6);
    expect(EFECTOS.tilt.rotY).toBeLessThanOrEqual(8);
    entre(EFECTOS.tilt.escala, 1.02, 1.05); entre(EFECTOS.tilt.escalaCalco, 1.02, 1.05);
    entre(MOTION.perspectiva, 800, 1200); entre(EFECTOS.magnetico.maxPx, 4, 8);
  });
});

describe('niveles', () => {
  it('el pedido de menos movimiento gana siempre', () => {
    expect(calcularNivel({ reducido: true, memoria: 16, nucleos: 12 })).toBe('reducido');
    expect(calcularNivel({ ahorro: true })).toBe('simple');
    expect(calcularNivel({ memoria: 2 })).toBe('simple');
    expect(calcularNivel({ memoria: 8, nucleos: 8 })).toBe('completo');
    expect(calcularNivel()).toBe('completo');
  });
  it('velocidad e intensidad llegan al CSS', () => {
    expect(ms(600, { velocidad: 2 })).toBe(300);
    const v = variablesCss(MOTION, { velocidad: 2, intensidad: 0.5 });
    expect(v['--m-hover']).toBe(`${MOTION.duracion.hover / 2}ms`);
    expect(v['--m-desplazamiento']).toBe(`${MOTION.desplazamiento / 2}px`);
  });
});

describe('cursor y scroll', () => {
  it('la inclinación y el imán no pasan del tope', () => {
    const t = Object.values(inclinacion(1, 1, EFECTOS.tilt)).map(Math.abs);
    expect(Math.max(...t)).toBeLessThanOrEqual(8);
    const m = Object.values(atraccion(1, 1, EFECTOS.magnetico)).map(Math.abs);
    expect(Math.max(...m)).toBeLessThanOrEqual(EFECTOS.magnetico.maxPx + 0.01);
  });
  it('parallax: quieto en el centro, acotado y más suave en celular', () => {
    const p = EFECTOS.parallax;
    expect(corrimiento(400, 800, 0.2, p, false)).toBe(0);
    expect(corrimiento(9000, 800, 0.5, p, false)).toBe(p.maxPx);
    expect(corrimiento(600, 800, 0.2, p, true)).toBeLessThan(corrimiento(600, 800, 0.2, p, false));
  });
  it('la historia recorre los seis momentos y termina en el último', () => {
    expect(MOMENTOS).toHaveLength(6);
    expect(momentoDe(0)).toBe(0); expect(momentoDe(0.2)).toBe(1); expect(momentoDe(0.8)).toBe(4);
    expect(momentoDe(1)).toBe(5); expect(momentoDe(2)).toBe(5); expect(momentoDe(-1)).toBe(0);
  });
});

describe('vuelo, doblez y contorno', () => {
  it('la curva sale de un punto y llega al otro', () => {
    const c = curva({ x: 0, y: 0 }, { x: 200, y: -100 }, 90);
    expect(c[0]).toMatchObject({ x: 0, y: 0 });
    expect(c.at(-1).x).toBeCloseTo(200); expect(c.at(-1).y).toBeCloseTo(-100);
  });
  it('reflejar un punto de la línea de doblez lo deja donde está', () => {
    const d = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    const [a, b, c, e, tx, ty] = matrizReflejo(d, 10);
    const p = { x: 10 * d.x, y: 10 * d.y };
    expect(a * p.x + c * p.y + tx).toBeCloseTo(p.x); expect(b * p.x + e * p.y + ty).toBeCloseTo(p.y);
  });
  it('el contorno rodea la figura y cierra', () => {
    const lado = 32;
    const datos = new Uint8Array(lado * lado);
    for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) datos[y * lado + x] = 255;
    const path = aPath(trazarContorno({ lado, datos }), lado);
    expect(path).toMatch(/^M/); expect(path).toMatch(/Z\s*$/i);
  });
});

describe('reglas', () => {
  it('no hay transición en el pago, ni al ir atrás, ni al cambiar un filtro', () => {
    expect(debeAnimar('/', '/categorias', 'PUSH')).toBe(true);
    expect(debeAnimar('/categorias', '/categorias', 'PUSH')).toBe(false);
    expect(debeAnimar('/', '/categorias', 'POP')).toBe(false);
    for (const r of SIN_TRANSICION) {
      expect(debeAnimar('/carrito', r, 'PUSH')).toBe(false);
      expect(debeAnimar(r, '/', 'PUSH')).toBe(false);
    }
  });
  it('cada hito del pack se mide una sola vez', () => {
    expect(hitoCruzado(10, [])).toBe(0); expect(hitoCruzado(30, [])).toBe(25);
    expect(hitoCruzado(30, [25])).toBe(0); expect(hitoCruzado(80, [25])).toBe(75);
    expect(hitoCruzado(50, [75])).toBe(0);
  });
});

describe('objetos: escala y límites', () => {
  it('6 cm ocupan 60 unidades en cualquier objeto', () => {
    for (const o of Object.values(OBJETOS)) expect((ubicar(o, o.centro, 6).width / 100) * encuadre(o).lado).toBeCloseTo(60);
  });
  it('la calco nunca se sale de la parte útil', () => {
    for (const id of SUPERFICIES) {
      const o = OBJETOS[id];
      const [ux, uy, uw, uh] = o.util;
      for (const p of [[-999, -999], [999, 999]]) {
        const [x, y] = acotar(o, p, 4);
        expect(x - 20).toBeGreaterThanOrEqual(ux - 0.01); expect(x + 20).toBeLessThanOrEqual(ux + uw + 0.01);
        expect(y - 20).toBeGreaterThanOrEqual(uy - 0.01); expect(y + 20).toBeLessThanOrEqual(uy + uh + 0.01);
      }
    }
  });
  it('en un cilindro se angosta hacia el borde; en un plano no', () => {
    expect(angostar(OBJETOS.termo, 45)).toBe(1);
    expect(angostar(OBJETOS.termo, 75)).toBeLessThan(1);
    expect(angostar(OBJETOS.notebook, 20)).toBe(1);
  });
  it('las escenas usan objetos que existen', () => {
    for (const e of [...ESCENAS_CONSUMO, ...ESCENAS_NEGOCIO, ...MOMENTOS]) expect(OBJETOS[e.objeto]).toBeTruthy();
  });
});
