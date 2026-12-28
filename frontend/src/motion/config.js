/**
 * Motion Design de EPICALCOS (spec 050) — EL ÚNICO ARCHIVO QUE SE TOCA PARA
 * AJUSTAR UNA ANIMACIÓN.
 *
 * - Apagar todo:       MOTION.activo = false
 * - Apagar un efecto:  EFECTOS.<id>.activo = false
 * - Más o menos:       MOTION.intensidad / MOTION.velocidad (1 = como está)
 *
 * `estado.js` pasa estos valores a variables CSS (`--m-*`) al arrancar, así que
 * el CSS y el JS no pueden decir cosas distintas: acá no hay espejo que mantener.
 *
 * Los rangos son del brief del 27/12/2026 y los cuida `motion.test.js`. Todo lo
 * que mueve algo se prueba primero en /motion-lab (`npm run dev`).
 */
export const MOTION = {
  activo: true,
  /** Multiplica desplazamientos, giros y profundidad. */
  intensidad: 1,
  /** Divide las duraciones: 2 = el doble de rápido. */
  velocidad: 1,

  /** Milisegundos. */
  duracion: {
    micro: 160,
    boton: 200,
    hover: 240,
    aparecer: 480,
    pagina: 280,
    producto: 700,
    cine: 1200
  },
  /** Entre hermanos de una grilla, con tope: la número 48 no puede esperar 3 s. */
  escalonado: 60,
  escalonadoTope: 420,

  curva: {
    /** Salida larga y suave: el gesto por defecto de la marca. */
    suave: 'cubic-bezier(0.22, 1, 0.36, 1)',
    /** power2.out: hover y micro. */
    corta: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    /** expo.out: lo que se pega. */
    pega: 'cubic-bezier(0.16, 1, 0.3, 1)',
    /** Resorte amortiguado: pasa 4 % y vuelve. Nunca más: es vinilo, no goma. */
    resorte: 'cubic-bezier(0.34, 1.3, 0.64, 1)'
  },

  /** px que recorre algo al aparecer. */
  desplazamiento: 22,
  /** Escala al presionar en táctil y con mouse. */
  presion: 0.97,
  /** px de la perspectiva 3D. */
  perspectiva: 950,
  /** 0-1: qué fracción de la distancia recorre por cuadro lo que sigue al cursor. */
  seguimiento: 0.16
};

/**
 * Los 13 efectos. `simple: false` = no corre en equipos limitados. Con
 * movimiento reducido no corre ninguno: se ve el estado final.
 */
export const EFECTOS = {
  preview: { n: 1, nombre: 'Interactive Product Preview', activo: true, simple: true, pasoTeclado: 3 },
  reveal: { n: 2, nombre: 'Product Reveal', activo: true, simple: true, etapaMs: 620 },
  scroll: { n: 3, nombre: 'Scroll-Driven', activo: true, simple: false, altoDesktop: 300, altoMobile: 220 },
  carrito: { n: 4, nombre: 'Add to Cart', activo: true, simple: true, ms: 620, arco: 90, maxVuelos: 4 },
  tilt: { n: 5, nombre: '3D Hover', activo: true, simple: false, rotX: 6, rotY: 8, escala: 1.03, escalaCalco: 1.05 },
  holo: { n: 6, nombre: 'Holographic', activo: true, simple: true, fuerza: 0.85 },
  progreso: { n: 7, nombre: 'Progress', activo: true, simple: true, papelitos: 16, celebracionMs: 900 },
  morph: { n: 8, nombre: 'Product Morphing', activo: true, simple: true, pausaMs: 2300, vueltas: 2 },
  kinetic: { n: 9, nombre: 'Kinetic Typography', activo: true, simple: true, ms: 520 },
  parallax: { n: 10, nombre: 'Parallax', activo: true, simple: false, factorMobile: 0.45, maxPx: 60 },
  pagina: { n: 11, nombre: 'Page Transitions', activo: true, simple: true, esperaMaxMs: 260 },
  magnetico: { n: 12, nombre: 'Magnetic Buttons', activo: true, simple: false, maxPx: 6 },
  peel: {
    n: 13, nombre: 'Sticker Peel', activo: true, simple: true,
    /** Fracción despegada: catálogo quieto, catálogo con el cursor en la punta, ficha en reposo, ficha al arrastrar. */
    borde: 0.14, bordeMax: 0.32, reposo: 0.07, parcialMax: 0.62, vueltaMs: 620
  }
};

export const IDS_EFECTOS = Object.keys(EFECTOS);

/** Rutas en las que nunca hay transición de página (ni al entrar ni al salir). */
export const SIN_TRANSICION = ['/checkout', '/pago-exitoso', '/pago-transferencia', '/pago-pendiente', '/pago-error'];
