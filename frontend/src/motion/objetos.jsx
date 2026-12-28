import { useId } from 'react';

/**
 * Los objetos donde se pega una calco (efectos 01, 02, 03 y 08), en medidas
 * REALES: 10 unidades = 1 cm. Una calco de 6 cm mide 60 sobre cualquiera, así
 * que la proporción sale sola y no se ajusta a ojo.
 *
 * El termo es la foto real de la marca. De los demás no hay fotos propias: son
 * dibujos y se rotulan "Simulación aproximada", nunca como foto del producto.
 *
 * `centro` = dónde va la calco. `util` = hasta dónde se puede mover (x, y, w, h).
 * `curvo` = radio, si es un cilindro: la calco se angosta al ir hacia el borde.
 * `extra` = calcos que acompañan en las escenas: [índice, x, y, cm, giro].
 */
const useIds = () => {
  const id = useId().replace(/:/g, '');
  return (n) => `${n}${id}`;
};
const Cilindro = ({ id, tonos }) => (
  <linearGradient id={id} x1="0" x2="1">
    {tonos.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
  </linearGradient>
);
const KRAFT = { claro: '#d9b186', medio: '#c89c6d', oscuro: '#a97f53', linea: '#8f6942' };

function Termo() {
  return <image href="/images/hero/termo.webp" x="0" y="0" width="90" height="325" preserveAspectRatio="xMidYMid meet" />;
}
function Notebook() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e3e4e8" /><stop offset=".45" stopColor="#c3c5cb" /><stop offset="1" stopColor="#9b9da5" />
        </linearGradient>
      </defs>
      <rect x="0" y="4" width="320" height="220" rx="13" fill="#6f7178" />
      <rect x="0" y="0" width="320" height="220" rx="13" fill={`url(#${g('a')})`} />
      <rect x="1.2" y="1.2" width="317.6" height="217.6" rx="12" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" />
      <path d="M118 220h84l-4 5h-76z" fill="#85878f" />
      <path d="M0 150 210 0h70L0 200z" fill="#fff" opacity=".12" />
    </>
  );
}
function Celular() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4b4b54" /><stop offset=".5" stopColor="#2b2b31" /><stop offset="1" stopColor="#1b1b1f" />
        </linearGradient>
      </defs>
      <rect x="-1.4" y="38" width="3" height="16" rx="1" fill="#3a3a41" />
      <rect x="0" y="0" width="75" height="160" rx="12" fill={`url(#${g('a')})`} stroke="#6c6c76" strokeWidth="1.4" />
      <rect x="5" y="5" width="30" height="30" rx="8" fill="#1a1a1e" stroke="#5a5a63" strokeWidth=".8" />
      {[[13, 13], [27, 20], [13, 27]].map(([x, y]) => (
        <g key={y}><circle cx={x} cy={y} r="5.4" fill="#0b0b0d" stroke="#66666f" strokeWidth=".9" /><circle cx={x - 1.4} cy={y - 1.6} r="1.3" fill="#7f8aa8" /></g>
      ))}
      <path d="M4 118 71 34v22L4 140z" fill="#fff" opacity=".05" />
    </>
  );
}
function Botella() {
  const g = useIds();
  return (
    <>
      <defs>
        <Cilindro id={g('a')} tonos={[[0, '#a9aab1'], [0.18, '#eeeef1'], [0.42, '#ffffff'], [0.72, '#d3d4d9'], [1, '#8d8e96']]} />
        <Cilindro id={g('t')} tonos={[[0, '#0d0d0f'], [0.3, '#4a4a50'], [0.65, '#26262a'], [1, '#0a0a0b']]} />
      </defs>
      <path d="M24 2h22v9H24z" fill={`url(#${g('t')})`} />
      <rect x="16" y="9" width="38" height="28" rx="4" fill={`url(#${g('t')})`} />
      <path d="M17 37h36c1 10 17 12 17 30v159a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14V67c0-18 16-20 17-30z" fill={`url(#${g('a')})`} />
      <rect x="0" y="222" width="70" height="3" fill="#000" opacity=".08" />
    </>
  );
}
function Valija() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4d4d55" /><stop offset=".5" stopColor="#323238" /><stop offset="1" stopColor="#222226" />
        </linearGradient>
      </defs>
      <path d="M130 40V8a8 8 0 0 1 8-8h104a8 8 0 0 1 8 8v32" fill="none" stroke="#8a8a93" strokeWidth="9" />
      <rect x="0" y="40" width="380" height="490" rx="42" fill={`url(#${g('a')})`} stroke="#6a6a73" strokeWidth="3" />
      {[62, 126, 254, 318].map((x) => <rect key={x} x={x - 3} y="62" width="6" height="446" rx="3" fill="#000" opacity=".22" />)}
      <rect x="150" y="50" width="80" height="16" rx="8" fill="#17171a" />
      {[42, 300].map((x) => <rect key={x} x={x} y="528" width="38" height="22" rx="8" fill="#141416" />)}
    </>
  );
}
function Vaso() {
  const g = useIds();
  return (
    <>
      <defs>
        <Cilindro id={g('a')} tonos={[[0, '#b9b9be'], [0.2, '#f3f3f5'], [0.45, '#ffffff'], [0.75, '#dcdce1'], [1, '#a2a2a9']]} />
        <Cilindro id={g('t')} tonos={[[0, '#101012'], [0.3, '#4b4b51'], [0.7, '#2a2a2e'], [1, '#0c0c0e']]} />
      </defs>
      <path d="M4 12h82l-11 98a5 5 0 0 1-5 4H20a5 5 0 0 1-5-4z" fill={`url(#${g('a')})`} />
      <rect x="0" y="6" width="90" height="9" rx="4" fill={`url(#${g('t')})`} />
      <path d="M8 6 11 0h68l3 6z" fill="#333338" />
    </>
  );
}
function Bolsa() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" x2="1"><stop offset="0" stopColor={KRAFT.claro} /><stop offset=".8" stopColor={KRAFT.medio} /><stop offset="1" stopColor={KRAFT.oscuro} /></linearGradient>
      </defs>
      <path d="M82 62C82 6 100 0 130 0s48 6 48 62" fill="none" stroke={KRAFT.oscuro} strokeWidth="6" />
      <path d="M0 58h260v318a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill={`url(#${g('a')})`} />
      <path d="M0 58h260v20H0z" fill={KRAFT.oscuro} opacity=".28" />
      <path d="M236 78v302M0 330l24-24h212" fill="none" stroke={KRAFT.linea} strokeOpacity=".35" strokeWidth="1.4" />
    </>
  );
}
function Caja() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dddde2" /></linearGradient>
      </defs>
      <path d="M12 6a5 5 0 0 1 5-5h86a5 5 0 0 1 5 5l12 42H0z" fill={`url(#${g('a')})`} />
      <path d="M0 50h120l-9 41a4 4 0 0 1-4 3H13a4 4 0 0 1-4-3z" fill="#ededf0" />
      <path d="M0 48h120v3.4H0z" fill="#9c9ca4" />
      <path d="M44 48h32v7a3 3 0 0 1-3 3H47a3 3 0 0 1-3-3z" fill="#cfcfd5" />
    </>
  );
}
function Packaging() {
  const g = useIds();
  return (
    <>
      <defs>
        <linearGradient id={g('a')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={KRAFT.claro} /><stop offset="1" stopColor={KRAFT.medio} /></linearGradient>
      </defs>
      <path d="M0 42 34 0h198l-32 42z" fill="#e3c19b" />
      <path d="M200 42 232 0v136l-32 46z" fill={KRAFT.oscuro} />
      <rect x="0" y="42" width="200" height="140" fill={`url(#${g('a')})`} />
      <path d="M84 42 112 0h20l-24 42v26H84z" fill="#f3e6d3" opacity=".75" />
    </>
  );
}
/** El pedido terminado: bolsa, caja y vaso juntos, con las mismas medidas. */
function Pedido() {
  return (
    <>
      <g transform="translate(0 0)"><Bolsa /></g>
      <g transform="translate(196 292)"><Caja /></g>
      <g transform="translate(296 266)"><Vaso /></g>
    </>
  );
}

export const OBJETOS = {
  termo: { nombre: 'Termo', w: 90, h: 325, radio: 14, centro: [45, 200], util: [4, 112, 82, 196], curvo: 45, Dibujo: Termo, extra: [[1, 45, 268, 5, 8]] },
  notebook: { nombre: 'Notebook', w: 320, h: 225, radio: 13, centro: [160, 110], util: [8, 8, 304, 204], Dibujo: Notebook, extra: [[1, 70, 62, 6, -9], [2, 252, 66, 6, 8], [3, 72, 158, 6, 6], [4, 250, 160, 6, -6]] },
  celular: { nombre: 'Celular', w: 75, h: 160, radio: 12, centro: [37.5, 98], util: [3, 38, 69, 118], Dibujo: Celular, extra: [] },
  botella: { nombre: 'Botella', w: 70, h: 240, radio: 14, centro: [35, 146], util: [3, 72, 64, 148], curvo: 35, Dibujo: Botella, extra: [] },
  valija: { nombre: 'Valija', w: 380, h: 550, radio: 42, centro: [190, 270], util: [20, 70, 340, 440], Dibujo: Valija, extra: [[1, 96, 150, 9, -9], [2, 286, 158, 9, 8], [3, 92, 396, 9, 7], [4, 288, 404, 9, -7]] },
  bolsa: { nombre: 'Bolsa de delivery', w: 260, h: 380, radio: 4, centro: [122, 200], util: [8, 86, 220, 284], Dibujo: Bolsa, extra: [] },
  caja: { nombre: 'Caja de hamburguesa', w: 120, h: 94, radio: 6, centro: [60, 28], util: [22, 4, 76, 86], Dibujo: Caja, extra: [] },
  vaso: { nombre: 'Vaso de café', w: 90, h: 114, radio: 6, centro: [45, 62], util: [16, 20, 58, 88], curvo: 38, Dibujo: Vaso, extra: [] },
  packaging: { nombre: 'Packaging', w: 232, h: 182, radio: 2, centro: [100, 116], util: [6, 48, 188, 128], Dibujo: Packaging, extra: [] },
  pedido: { nombre: 'Pedido terminado', w: 386, h: 386, radio: 4, centro: [112, 190], util: [8, 86, 220, 200], Dibujo: Pedido, extra: [[0, 256, 320, 5, 0], [0, 341, 330, 5, 0]] }
};

export const SUPERFICIES = ['termo', 'notebook', 'celular', 'botella', 'vaso', 'bolsa', 'caja', 'packaging'];

/** El cuadrado que contiene al objeto, con aire: el sistema de coordenadas de la escena. Puro. */
export function encuadre(o, aire = 1.06) {
  const lado = Math.max(o.w, o.h) * aire;
  return { lado, x0: (lado - o.w) / 2, y0: (lado - o.h) / 2 };
}

/** Dónde y de qué ancho queda una calco de `cm` en la escena, en %. Puro. */
export function ubicar(o, [x, y], cm) {
  const { lado, x0, y0 } = encuadre(o);
  return { left: ((x0 + x) / lado) * 100, top: ((y0 + y) / lado) * 100, width: ((cm * 10) / lado) * 100 };
}

/** Mantiene la calco adentro de la parte útil; si no entra, la centra. Puro. */
export function acotar(o, [x, y], cm) {
  const m = (cm * 10) / 2;
  const [ux, uy, uw, uh] = o.util;
  const eje = (v, desde, largo) => (largo <= m * 2 ? desde + largo / 2 : Math.max(desde + m, Math.min(desde + largo - m, v)));
  return [eje(x, ux, uw), eje(y, uy, uh)];
}

/** Cuánto se angosta sobre un cilindro según lo lejos que está del centro. Puro. */
export function angostar(o, x) {
  if (!o.curvo) return 1;
  const t = Math.min(0.9, Math.abs(x - o.w / 2) / o.curvo);
  return Math.sqrt(1 - t * t);
}

export function DibujoObjeto({ id }) {
  const o = OBJETOS[id];
  const { lado, x0, y0 } = encuadre(o);
  return (
    <svg viewBox={`${-x0} ${-y0} ${lado} ${lado}`} aria-hidden="true" focusable="false">
      <ellipse cx={o.w / 2} cy={o.h + lado * 0.012} rx={o.w * 0.56} ry={lado * 0.018} fill="#000" opacity=".38" />
      <o.Dibujo />
    </svg>
  );
}
