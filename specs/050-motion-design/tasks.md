# Tasks — Motion Design en todo el sitio

| | |
|---|---|
| **Spec** | `050-motion-design` |
| **Design** | [`design.md`](design.md) |
| **Estado** | `IMPLEMENTADA` |

Autorización: el pedido del 27/12/2026 ("Quiero que ejecutes la implementación
completa").

- [x] **0.1** Auditar el sitio y medir la línea de base. *Verificación*: 1036 tests en verde, medición guardada
- [x] **0.2** Rama propia en un worktree. *Verificación*: `feat/050-motion-design`
- [x] **1.1** `motion/config.js` y `estado.js`. *Verificación*: `motion.test.js` cuida los rangos
- [x] **2.1** Add to Cart. *Verificación*: el contador suma antes de que termine el vuelo; no quedan copias colgadas
- [x] **2.2** Sticker Peel y 3D Hover en catálogo y ficha. *Verificación*: respeta siluetas irregulares
- [x] **2.3** Progreso del pack y envío gratis. *Verificación*: 0 a 10, celebra una vez, vuelve a 9 al quitar
- [x] **3.1** Vitrina (reveal, morph, tipografía) en Home, landings y /negocio
- [x] **3.2** Parallax, botones magnéticos y transiciones. *Verificación*: "atrás" conserva el scroll
- [x] **4.1** Simulador y comparador de materiales. *Verificación*: archivo propio, dedo, teclado
- [x] **4.2** Historia con scroll. *Verificación*: seis momentos; con movimiento reducido es una lista
- [x] **5.1** Motion Lab. *Verificación*: los 13 en secuencia; ausente del build de producción
- [x] **5.2** Fase 3 de la plantilla (espejo de precios): no aplica, no se tocan precios
- [x] **6.1** `docs/analytics.md`, `docs/architecture.md`, `docs/QA-CHECKLIST.md`
- [x] **7.1** Validar contra [`acceptance.md`](acceptance.md)

## Hallazgos fuera de scope

| Hallazgo | Dónde | Propuesta |
|---|---|---|
| `/#faq` no llega a la pregunta: queda corto por las secciones que cargan al bajar (ya pasaba antes) | `ScrollToHash` en `App.jsx` | Volver a alinear cuando termina el scroll |
| El LCP de `/negocio` ronda los 3 s (ya era así): foto de 131 KB y el logo del header, que se baja dos veces (74 KB) | `Header.jsx`, `negociosFotos.js` | Logo en un archivo chico y una versión de la foto para celular |
| La ficha tiene su LCP en 2,6 a 2,7 s con 4G lenta (ya era así) | `Producto.jsx` | Anticipar la foto desde el HTML prerenderizado |
| En celular, el aviso de "agregado" con nombre largo se parte en cinco líneas y queda como un globo (ya era así) | `CartContext.jsx` | Nombre corto o esquinas menos redondas |
| El botón flotante "10% OFF" tapa parte de los CTA en celular | `WelcomePopup` | Esconderlo mientras haya un CTA debajo |
| No hay fotos propias de notebook, celular, botella ni packaging con calcos | — | Con fotos reales, el simulador puede reemplazar los dibujos |

## Bitácora

| Qué cambió respecto al diseño | Motivo |
|---|---|
| La protagonista pasó del carpincho al mate | El recorte del carpincho no tiene borde blanco y se perdía sobre lo oscuro |
| El simulador suma "Acercar" | A escala real, 6 cm en un termo no dejan ver la diferencia entre materiales |
| El holográfico pasó de `color-dodge` a `multiply` + `screen` | Sobre blanco y colores claros no se notaba |
| Las portadas no llevan parallax | Ya tienen inclinación |
| El "Cargando…" ocupa una pantalla y el armador reserva lugar para la grilla | El CLS ya estaba en 0,13 a 0,31 antes de esta spec, por encima del 0,1 pedido |
| El vuelo y el CSS de las escenas bajan aparte (`vueloDiferido.js`, `escenas.css`) | La primera medición dio 50 a 70 ms más de LCP |
| La foto del hero de /negocio se pide junto con el código de la ruta | Una medición dio 0,6 s más de LCP; repetida, la diferencia quedó en 0,1 s |
