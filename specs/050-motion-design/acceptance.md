# Acceptance — Motion Design en todo el sitio

| | |
|---|---|
| **Spec** | `050-motion-design` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Validado el** | 27/12/2026 (local y producción) |

Medido en Chrome headless sobre el build de producción. ✅ cumple · 🟡 cumple en
parte · ❌ no cumple · ⏭️ no aplica o no se probó, con el motivo.

## 1. Criterios funcionales

| ID | Criterio | Resultado |
|---|---|---|
| AC-0 | Los parámetros salen de `motion/config.js`; un test cuida los rangos | ✅ |
| AC-1 | Un PNG propio se ve en el simulador, se mueve con dedo y flechas, cambia de superficie, tamaño y material; el logo subido en /negocio también | ✅ |
| AC-2 | La misma calco pasa por las cinco etapas con el CTA a la vista | ✅ |
| AC-3 | Seis momentos atados al scroll, sin tocarlo | ✅ |
| AC-4 | El contador suma sin esperar al vuelo; no quedan copias colgadas | ✅ |
| AC-5 | La tarjeta se inclina con el cursor dentro del tope | ✅ |
| AC-6 | El tornasolado respeta la silueta; mirarlo no lo elige; muestra recargo y mínimo | ✅ |
| AC-7 | Pack de 10: avanza, celebra al completar, vuelve a 9 al quitar | ✅ |
| AC-8 | Termo a valija, y bolsa a pedido terminado | ✅ |
| AC-9 | El título cambia sin mover la página, con pausa y texto fijo para lectores | ✅ |
| AC-10 | Capas del hero desde 1280 px y antes/después | ✅ |
| AC-11 | Entrar a una ficha arranca arriba; "atrás" vuelve al mismo lugar que antes de la spec | ✅ |
| AC-12 | Imán solo en CTA destacados; ninguno en el checkout | ✅ |
| AC-13 | Punta en la grilla y arrastre en la ficha, sobre siluetas irregulares | ✅ |
| AC-14 | El lab reproduce los 13; no está en el build de producción | ✅ |

## 2. Criterios no funcionales

Medianas de 5 corridas intercaladas, 375 px, CPU 4x, 150 ms y 1,6 Mbps.

| Página | LCP antes → después (ms) | CLS antes → después | INP antes → después (ms) |
|---|---|---|---|
| Home | 1468 → 1496 | 0,050 → 0,050 | 80 → 72 |
| Categoría | 1552 → 1604 | 0,133 → 0,072 | 88 → 80 |
| Ficha | 2608 → 2696 | 0,105 → 0,048 | 72 → 80 |
| Personalizados | 1708 → 1788 | 0,192 → 0,049 | 80 → 80 |
| Negocio | 3136 → 3708 (repetida: 3014 → 3148) | 0,206 → 0,063 | 64 → 72 |
| Armador | 1560 → 1612 | 0,314 → 0,050 | 56 → 64 |

| ID | Criterio | Resultado |
|---|---|---|
| ANF-1 | CLS ≤ 0,1 en las seis páginas (antes, una de seis) | ✅ |
| ANF-2 | INP ≤ 200 ms (sobre abrir el carrito) | ✅ |
| ANF-3 | LCP ≤ 2,5 s | 🟡 cuatro de seis; ficha y negocio ya pasaban de 2,5 s |
| ANF-4 | Ninguna página peor que antes | 🟡 el LCP sube 30 a 130 ms: ~10 KB más de arranque |
| ANF-5 | 60 cuadros al scrollear | 🟡 58 a 60 |
| ANF-6 | Sin desborde ni nada cortado a 320, 375, 390, 430, 768, 1024, 1440 y 1920 px | ✅ |
| ANF-7 | Movimiento reducido: sin animaciones en curso, historia como lista | ✅ |
| ANF-8 | Memoria: mismos nodos y escuchas después de 10 recorridos | ✅ |
| ANF-9 | Sin dependencias nuevas; sin secretos en el bundle | ✅ |
| ANF-10 | Equipos reales (iPhone, Android) y Safari | ⏭️ no se probó: solo Chrome |
| ANF-11 | Lector de pantalla real | ⏭️ no se probó: solo marcado, foco y teclado |

## 3. Regresión

| ID | Criterio | Resultado |
|---|---|---|
| REG-1 | Suite completa: 1052 pasados, 14 salteados | ✅ |
| REG-2 | Compra por Mercado Pago de punta a punta | ⏭️ sin pagos reales, por pedido; probado hasta el formulario |
| REG-3 | Compra por transferencia de punta a punta | ⏭️ ídem |
| REG-4 | Envío en las tres zonas | ✅ `envio.test.js` |
| REG-5 | Sin `price_mismatch` | ✅ no se tocó ningún archivo de precios; tests de paridad |
| REG-6 | El carrito sobrevive a recargar | ✅ |
| REG-7 | `purchase` una sola vez; celebración solo con pago aprobado, no al refrescar ni pendiente | ✅ |
| REG-8 | `value` del `purchase` | ✅ el cálculo no cambió |

## 4. Analytics

Los cinco eventos nuevos pasan por `lib/analytics.js` y no llevan datos de la
persona. ⏭️ Falta verlos llegar en GA4 DebugView.

## 5. Paridad de precios

⏭️ No aplica: no se tocó ningún precio, promo, cupón ni envío.

## 6. Producción (27/12/2026, commit `12e67624`)

En https://epicalcos.com, a 375 y 1280 px, con el tracking y las functions
bloqueados para no ensuciar métricas ni crear pedidos.

| Criterio | Resultado |
|---|---|
| Ocho direcciones (Home, categoría, ficha, negocio, armador, carrito, termo, sitemap) responden 200 | ✅ |
| Vitrina, historia y simulador presentes | ✅ |
| Agregar desde la grilla suma una línea y la calco vuela al carrito | ✅ |
| El checkout carga sus 6 campos (no se envió ningún pedido) | ✅ |
| `/motion-lab` no muestra el lab ni figura en el sitemap | ✅ |
| Consola sin errores propios | ✅ |
| Rendimiento medido sobre el dominio real | ⏭️ no se midió: los números de arriba son del build local |
