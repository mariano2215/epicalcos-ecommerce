import { useEffect, useState } from 'react';
import { leerAlfa } from './alfa.js';
import { trazarContorno, aPath } from './contorno.js';
import { OBJETOS, DibujoObjeto, ubicar, angostar } from './objetos.jsx';
import './escenas.css';

const paths = new Map();
/** La línea de corte de una imagen (un `path` de 100 × 100), o '' mientras no está. */
export function useContorno(src) {
  const [d, setD] = useState(() => paths.get(src) || '');
  useEffect(() => {
    if (!src) return undefined;
    if (paths.has(src)) return void setD(paths.get(src));
    let vivo = true;
    const img = new Image();
    img.onload = () => {
      const alfa = leerAlfa(img);
      const p = alfa ? aPath(trazarContorno(alfa), alfa.lado) : '';
      if (paths.size > 40) paths.clear();
      paths.set(src, p);
      if (vivo) setD(p);
    };
    img.src = src;
    return () => { vivo = false; };
  }, [src]);
  return d;
}

/**
 * Las etapas de una calco (Product Reveal y Scroll-Driven):
 *   0 superficie lisa · 1 el diseño · 2 el corte · 3 vinilo · 4 pegada
 * De una a otra solo cambian clases: el CSS interpola, y por eso anda igual
 * para adelante y para atrás.
 *
 * `extras` = mostrar las calcos que acompañan. El dibujo es decorativo para un
 * lector de pantalla: el texto de al lado cuenta lo mismo.
 */
export default function Escena({ objeto, calco, etapa = 4, extras = false, calcos = [], cm = 6, className = '', children }) {
  const o = OBJETOS[objeto];
  const d = useContorno(etapa >= 1 && etapa < 4 ? calco : null) || paths.get(calco) || '';
  const grande = objeto === 'valija' ? 12 : objeto === 'bolsa' || objeto === 'pedido' ? 9 : cm;
  const pos = ubicar(o, o.centro, grande);
  // En las etapas 1 a 3 la calco está "en la mano": al centro y grande.
  const mano = { x: ((50 - pos.left) / pos.width) * 100, y: ((50 - pos.top) / pos.width) * 100, s: 58 / pos.width };
  return (
    <div className={`escena ${className}`} aria-hidden="true">
      <div key={objeto} className="escena__capa escena__objeto" data-fondo={etapa >= 1 && etapa <= 3 ? '' : undefined}>
        <DibujoObjeto id={objeto} />
      </div>
      {extras &&
        o.extra.map(([i, x, y, c, giro], n) => {
          const p = ubicar(o, [x, y], c);
          return (
            <img
              key={`${objeto}${n}`}
              src={calcos[i] || calco}
              alt=""
              loading="lazy"
              decoding="async"
              className="escena__extra"
              style={{ left: `${p.left}%`, top: `${p.top}%`, width: `${p.width}%`, rotate: `${giro}deg`, animationDelay: `${160 + n * 60}ms` }}
            />
          );
        })}
      <div
        className="escena__calco"
        data-etapa={etapa}
        style={{
          left: `${pos.left}%`, top: `${pos.top}%`, width: `${pos.width}%`,
          '--dx': `${mano.x.toFixed(1)}%`, '--dy': `${mano.y.toFixed(1)}%`, '--ds': mano.s.toFixed(3), '--sx': angostar(o, o.centro[0]).toFixed(3)
        }}
      >
        <img src={calco} alt="" decoding="async" />
        <span className="escena__brillo" style={{ '--holo-mascara': `url("${calco}")` }} />
        {d && (
          <svg viewBox="0 0 100 100" className="escena__corte"><path d={d} pathLength="100" className="corte" /></svg>
        )}
      </div>
      {children}
    </div>
  );
}
