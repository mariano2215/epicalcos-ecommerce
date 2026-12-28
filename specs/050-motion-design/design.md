# Design — Motion Design en todo el sitio

| | |
|---|---|
| **Spec** | `050-motion-design` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Fecha** | 27/12/2026 |

## 0. Hallazgos del discovery

| Pregunta | Hallazgo |
|---|---|
| ¿Ya existe algo parecido? | `Reveal`, `lib/motion.js`, hover de `StickerCard`, `StickerField` (sin montar) y `HeroCalcos` (sin montar). La rama remota `claude/epicalcos-motion-graphics-ibccqi` tiene un sistema de agosto, nunca mergeado y con números de spec viejos: no se usa |
| ¿Toca el camino de precios? | No. Se LEEN `ESCALERA`, `proximoEscalon`, `ahorroVsInicial` |
| ¿Qué comentario del código cambia? | `.grid-rise` tenía `fill-mode: both` y por eso ningún hover con `transform` funcionaba en las grillas. Pasa a `backwards`: el estado final es el natural de la tarjeta, así que se ve igual y libera el `transform` para la inclinación |
| ¿Qué dependía de un defecto? | Al navegar, el "Cargando…" acortaba la página y eso dejaba el scroll arriba. Con las transiciones ese cartel ya no aparece: el scroll arriba pasa a ser explícito en cada navegación nueva (no en "atrás") |

## 1. Arquitectura

Sin dependencias: CSS, Web Animations, View Transitions y canvas 2D. GSAP y
framer-motion se descartaron: suman 30 a 45 kB gzip a un sitio que hoy baja
~127 kB, para cosas que el navegador ya hace.

```
motion/config.js      ← lo ÚNICO que se toca para ajustar
motion/estado.js      nivel (completo / simple / reducido), variables CSS, ajustes del lab
motion/puntero.js     UN escucha para inclinación, punta, luz y botones (se baja en reposo, solo con mouse)
motion/parallax.js    UN escucha de scroll, solo lo visible
motion/pelado.js      geometría del doblez + capas
motion/vuelo.js       copia que vuela e impulso del carrito
motion/contorno.js    línea de corte a partir de la transparencia
```

**El doblez.** Se elige una línea; lo que queda de un lado se recorta y del otro
se dibuja reflejado, enmascarado con la MISMA imagen y pintado como reverso. Por
eso respeta siluetas irregulares y transparencias sin preparar ningún archivo.
Las capas se crean al pasar el cursor y se destruyen al salir: una grilla de 48
calcos quieta no cuesta nada.

**Un escucha, no uno por tarjeta.** Las tarjetas llevan un atributo (`data-tilt`,
`data-peel`) y el controlador las busca con `closest`.

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| Agregar primero, animar después | Animar y agregar al terminar | Si la animación falla o se corta, la venta no |
| "Atrás" sin transición | Animar todo | El navegador restaura el scroll en ese instante; demorarlo lo rompe |
| Holográfico solo en el configurador | También en la ficha | Las calcos del catálogo no se venden tornasoladas |
| Superficies dibujadas, termo en foto | Fotos de stock | No hay fotos reales de las demás; un dibujo rotulado no promete lo que no es |
| Reveal + morph + tipografía en un bloque | Tres secciones | Una idea por sección (spec 014) |
| Lab fuera del bundle de producción | Ruta con contraseña | Lo que no está no se puede encontrar |

## 2. Módulos compartidos que se tocan

| Módulo | Lo importan | Cambio | Riesgo |
|---|---|---|---|
| `lib/analytics.js` | ~40 archivos | Cinco funciones nuevas; nada existente cambia | 🟢 |
| `lib/vistaCalco.js` | `VistaPrevia` | Opción `conSombra` (por defecto, igual que hoy) | 🟢 |
| `components/StickerCard.jsx` | Home, categoría, landings, sugeridos | Atributos y disparo del vuelo | 🟡 |
| `App.jsx` | `main.jsx` | `TransicionRutas` envuelve las rutas | 🟡 |
| `CartContext.jsx`, `config/pricing.js`, `config/site.js`, `functions/**` | — | **No se tocan** | — |

## 3. Manejo de errores

Todo disparo de animación va en `try/catch` después de la acción comercial. Si
`animate`, `startViewTransition` o el canvas no existen, se ve el estado final.

## 4. Migración y vuelta atrás

No hay datos que migrar. Para apagar todo: `MOTION.activo = false`. Para apagar
uno: `EFECTOS.<id>.activo = false`. Para sacarlo: revertir los commits de esta
spec.
