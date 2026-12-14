# Acceptance — Escalera de packs: mínimo 10 calcos y precio por cantidad

| | |
|---|---|
| **Spec** | `047-escalera-de-packs` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Validado el** | |
| **Resultado** | ⬜ pendiente |

> Los montos son los de `requirements.md` §9.1 y §9.2 con las recomendaciones
> de §0. Si Mariano elige otra opción, se actualizan acá **antes** de
> implementar.

---

## Cómo se valida

1. `npm test` desde la raíz, con las 4 combinaciones de los interruptores 3x2 / 2x1.
2. Vista previa de Netlify del PR, a **375 × 812** (celular) y **1280 × 800**.
3. Carritos armados a mano en la vista previa; checkout hasta la preferencia de
   Mercado Pago **sin pagar**. Transferencia solo con un mail de prueba.
4. Llamadas directas a `validateAndPriceOrder()` en los tests para lo que la
   web no deja hacer (9 calcos, relleno inventado).
5. Después del deploy: los criterios marcados **(prod)** se repiten en
   epicalcos.com.

---

## 1. Criterios funcionales

### Precio

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-P1 | *(RF-P1, RF-P2)* 10 / 25 / 50 / 100 / 250 calcos mezclando catálogo y personalizadas dan **$16.900 / $29.900 / $42.900 / $55.900 / $112.500** exactos en drawer, /carrito, checkout y en la preferencia de MP | carritos en la vista previa + `escalera.test.js` **(prod: 10 y 25)** | ⬜ |
| AC-P2 | *(RF-P3)* Con 18 calcos el total es $29.900 y aparece "te llevás 7 calcos más": eligiendo 7 el total no cambia; sacando 1 (17) da $28.730 | vista previa | ⬜ |
| AC-P3 | *(RF-P3)* De 10 a 1.000 calcos, sumar una nunca baja el total | `escalera.test.js` | ⬜ |
| AC-P4 | *(RF-P4)* Con el carrito vacío una ficha dice $1.690 c/u; con 30 calcos en el carrito, la misma ficha dice $1.196 c/u y "baja con la cantidad" | vista previa | ⬜ |
| AC-P5 | *(RF-P6)* No hay 9 cm en ninguna ficha ni selector; un carrito guardado con una de 9 cm la pierde con el aviso | vista previa + `localStorage` sembrado | ⬜ |
| AC-P6 | *(RF-P7)* Tornasolado: con 99 en total no se puede pagar; con 100, $75.900 | vista previa + test | ⬜ |
| AC-P7 | *(RF-P8)* Ninguna pantalla ofrece la promo x100, Negocio a $52.999, el 50 % mayorista ni la escala de la 032 | recorrido + grep de Fase 6 | ⬜ |
| AC-P8 | *(RF-P9)* Carritos guardados con `pack:mayorista100`, `negocio:{ts}`, `volumen:6cm:vinilo-blanco:250:{ts}` y `pack:mayorista:4cm:{ts}` ×120 se pagan con $55.900, $55.900, $112.500 y 120 × $559 respectivamente | `localStorage` sembrado + test del servidor | ⬜ |
| AC-P9 | *(RF-P10)* 2 packs de Polaroid + 10 calcos: las Polaroid cuestan lo mismo que hoy y el escalón es el de 10 | vista previa | ⬜ |

### Mínimo

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-M1 | *(RF-M1)* Con 6 calcos el botón está deshabilitado en drawer, /carrito y checkout y dice "Te faltan 4 calcos para completar el mínimo de 10 unidades"; con 9, "Te falta 1 calco…" | vista previa | ⬜ |
| AC-M2 | *(RF-M2)* El servidor rechaza 9 calcos con `below_minimum` y el checkout muestra el mensaje | test + payload manipulado en la vista previa | ⬜ |
| AC-M3 | *(RF-M4)* Un carrito solo de tatuajes se paga sin mínimo | vista previa | ⬜ |
| AC-M4 | *(RF-M5)* "Desde 10 calcos" se lee en el hero, en la sección de packs y en la ficha antes de agregar nada | recorrido a 375 px | ⬜ |

### Transferencia y envío

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-T1 | *(RF-T1)* Con 10 calcos ($16.900) la transferencia no descuenta y el checkout dice cuánto falta; con 25, cobra $26.900 | vista previa **(prod)** | ⬜ |
| AC-T2 | *(RF-T1)* Productos por $29.899 → sin descuento; $29.900 → con descuento | test del servidor | ⬜ |
| AC-T3 | *(RF-T2)* La tarjeta del x50 dice $38.600 con transferencia y el checkout cobra $38.600 | vista previa | ⬜ |
| AC-T4 | *(RF-T3)* Ningún texto dice "desde 1 calco" ni "en cualquier compra" | grep de Fase 6 | ⬜ |
| AC-E1 | *(RF-E1, RF-E2)* x50 por transferencia a Rosario: envío $0. x100 por transferencia a Córdoba: envío $0 | vista previa + test | ⬜ |
| AC-E2 | *(RF-E3)* x50 a Córdoba paga $8.500; 65 calcos a Córdoba ($55.770) viaja gratis | test | ⬜ |
| AC-E3 | Ningún flag del cliente pone el envío en 0 (el caso de Buenos Aires de `envio.test.js` sigue verde) | test | ⬜ |

### Header y Home

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-H1 | *(RF-H1, RF-H2)* Arriba del menú hay **una** franja con "🚚 Envío gratis desde $ 35.000 en Rosario y $ 55.000 al resto del país" y "💸 10% OFF por transferencia desde $ 29.900" | captura 375 px **(prod)** | ⬜ |
| AC-H2 | *(RF-H3)* Ninguna fecha vencida en la franja (con el reloj al 19/12 no hay frase de Navidad) | test de `anunciosVigentes` | ⬜ |
| AC-H3 | *(RF-H4)* La franja se frena con un toque y con foco de teclado | vista previa | ⬜ |
| AC-HO1 | *(RF-HO1, RF-HO2)* H1 y subtítulo con el texto exacto; "+72" sale de `CATEGORY_COUNT` | captura + test | ⬜ |
| AC-HO2 | *(RF-HO3)* Las dos tarjetas llevan a `/armar-pack?n=10` y a `/negocio`; "Desde $X c/u" coincide con el Pack Negocio Pro ($450) | vista previa | ⬜ |
| AC-S1 | *(RF-S1, RF-S5)* Las 5 tarjetas muestran cantidad, total, por calco, ahorro, transferencia y envío, iguales a §9.1 | captura + test de la sección | ⬜ |
| AC-S2 | *(RF-S2)* La x50 tiene borde de acento, el badge de P-15, $38.600 con transferencia y "Envío gratis en Rosario" | captura | ⬜ |
| AC-S3 | *(RF-S3)* Cada CTA abre el armador con esa meta (x25 → `?n=25`) | vista previa | ⬜ |
| AC-S4 | *(RF-S4)* A 375 px la página no tiene scroll horizontal | `document.documentElement.scrollWidth === 375` | ⬜ |
| AC-L1 | *(RF-L1)* El footer muestra el logo real | captura | ⬜ |
| AC-L2 | *(RF-L2)* "Los más elegidos": 8 diseños; "+ Sumar al pack" agrega sin salir del Home | vista previa | ⬜ |
| AC-L3 | *(RF-L3)* El FAQ muestra 6 preguntas; "Ver todas" y las pestañas muestran el resto; el JSON-LD tiene las 23 | vista previa + `read_page` | ⬜ |
| AC-L4 | *(RF-L4)* "¿Cuál es el pedido mínimo?" dice 10 calcos combinables | vista previa | ⬜ |

### Carrito

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-C1 | *(RF-C1)* Con 30 calcos: "Sumá 20 calcos y cada una te sale $858" (o el relleno si corresponde) | vista previa | ⬜ |
| AC-C2 | *(RF-C2)* Sin zona: dos metas de envío; con Córdoba elegida, solo la nacional | vista previa | ⬜ |
| AC-C3 | *(RF-C3)* Desglose con calcos, escalón, por calco, subtotal, ahorro y transferencia | captura | ⬜ |
| AC-C4 | *(RF-C5)* Para los 9 carritos de la tarea 2.11, drawer = /carrito = checkout = preferencia de MP | vista previa | ⬜ |
| AC-C5 | *(RF-C6)* En el drawer a 375 × 812 el botón se ve sin scrollear con 5 líneas en el carrito | captura | ⬜ |

### Textos y canales

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| AC-X1 | *(RF-X1)* El grep de la tarea 0.3 sobre el build y las fuentes no encuentra texto visible con precios ni reglas viejas | `grep` sobre `frontend/dist` y fuentes | ⬜ |
| AC-X2 | *(RF-X2)* Términos dice mínimo 10 calcos | vista previa | ⬜ |
| AC-X3 | *(RF-X3)* El mail al cliente y el aviso interno de un pedido de 18 calcos dicen "Pack x25" y "7 calcos sorpresa" | test de `notify` + pedido de prueba por transferencia | ⬜ |
| AC-X4 | Feed de Meta regenerado con el precio de P-14 | `head public/data/meta-catalog.csv` **(prod)** | ⬜ |

---

## 2. Criterios no funcionales

| ID | Criterio | Cómo se verifica | Resultado |
|---|---|---|---|
| ANF-1 | **Mobile** — todo a 375 px sin scroll horizontal | DevTools 375 × 812 | ⬜ |
| ANF-2 | **Performance** — el LCP del Home sigue siendo el H1 y no empeora | Lighthouse antes/después en la vista previa | ⬜ |
| ANF-3 | **Accesibilidad** — botón deshabilitado con el motivo anunciado; progreso con texto; 44 px; foco visible | teclado + lector de pantalla del sistema | ⬜ |
| ANF-4 | **Compatibilidad** — los carritos de AC-P8 y AC-P5 no quedan trabados | `localStorage` sembrado | ⬜ |
| ANF-5 | **Sin dependencias nuevas** | `git diff package.json frontend/package.json` vacío | ⬜ |
| ANF-6 | **Sin secretos en el bundle** | `grep` sobre `frontend/dist` | ⬜ |
| ANF-7 | **Exactitud** — paridad frontend/servidor para 1 a 1.000 calcos, MP y transferencia, con y sin EPICA10 | `escalera.test.js` | ⬜ |

---

## 3. Edge cases

| Caso | Comportamiento esperado | Resultado |
|---|---|---|
| 10 calcos y baja a 9 en el checkout | Bloquea sin borrar lo tipeado | ⬜ |
| 18 calcos, 4 cm y 6 cm mitad y mitad | Relleno en 6 cm | ⬜ |
| 18 calcos, 12 en 4 cm | Relleno en 4 cm | ⬜ |
| Payload con relleno 8 en vez de 7 | `relleno_invalido` | ⬜ |
| Payload con `fixed:material-holografico` | Rechazo; el carrito guardado ya no la tiene | ⬜ |
| 10 calcos + 1 hoja de tatuajes por transferencia | 10 % sobre todo ($32.900 → lo que corresponda por unidad) | ⬜ |
| 25 calcos + EPICA10 + transferencia a Rosario | 20 % en calcos; envío $4.500 (vidriera $29.900 < $35.000) | ⬜ |
| Navegador de Instagram (sin storage) | Escalera, mínimo y relleno funcionan | ⬜ |
| Checkout abierto durante el deploy | `price_mismatch` → recargar → total nuevo | ⬜ |

---

## 4. Regresión

| ID | Criterio | Resultado |
|---|---|---|
| REG-1 | Todos los tests pasan (cantidad anotada en tasks 7.4) | ⬜ |
| REG-2 | Compra por **Mercado Pago** de punta a punta hasta la preferencia, con los ítems correctos | ⬜ |
| REG-3 | Compra por **transferencia** de punta a punta (mail de prueba): pedido en el CRM y mails | ⬜ |
| REG-4 | Envío correcto en Rosario / ciudades próximas / interior, y retiro gratis | ⬜ |
| REG-5 | Ningún checkout válido se rechaza con `price_mismatch` | ⬜ |
| REG-6 | El carrito sobrevive al refresh | ⬜ |
| REG-7 | `purchase` se dispara una sola vez | ⬜ |
| REG-8 | `value` del `purchase` = lo cobrado (con descuento y envío) | ⬜ |
| REG-9 | Polaroid, tatuajes e imprimibles: mismos precios que antes | ⬜ |
| REG-10 | MUESTRA GRATIS sigue apareciendo desde 100 calcos y no antes | ⬜ |
| REG-11 | El plazo de producción 100+ (P-6) sigue en carrito, checkout, mail y FAQ | ⬜ |

---

## 5. Analytics

| Evento | Se dispara cuando | Parámetros correctos | Resultado |
|---|---|---|---|
| `select_promotion` | CTA de una tarjeta de pack | `promotion_id: pack_x50`, `creative_slot` | ⬜ |
| `minimo_bloqueado` | bloqueo visible, una vez por sesión y origen | `calcos`, `faltan`, `origen` | ⬜ |
| `promo_unlock` | cruza 25 / 50 / 100 / 250 | `promo: escalon_25`… | ⬜ |
| `relleno_pack` / `relleno_elegido` | aparece el relleno / toca "elegilas" | `calcos`, `pack`, `relleno` | ⬜ |
| `add_to_cart` | "+ Sumar al pack" en "Los más elegidos" | `item_list_name: Los más vendidos` | ⬜ |
| `faq_ver_todas` | "Ver todas las preguntas" | — | ⬜ |

---

## Definition of Done

- [ ] Todos los AC, ANF, edge cases y REG en ✅ (o ❌ explicado y aceptado por Mariano)
- [ ] `npm test` verde en las 4 combinaciones
- [ ] Deploy hecho en la fecha acordada y verificado en producción (**prod**)
- [ ] Feed de Meta regenerado
- [ ] `docs/business-rules.md` y `docs/analytics.md` actualizados
- [ ] Specs 040, 041 y 043 marcadas según P-13
- [ ] `requirements.md` en `DONE`
