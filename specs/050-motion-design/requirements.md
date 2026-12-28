# Requirements — Motion Design en todo el sitio

| | |
|---|---|
| **Spec** | `050-motion-design` |
| **Estado** | `IN PROGRESS` |
| **Fecha** | 27/12/2026 |
| **Autor** | Claude, a partir del pedido de Mariano del 27/12/2026 |

> **Este documento define QUÉ debe suceder, no CÓMO.**

**Autorización.** El pedido dice "Quiero que ejecutes la implementación
completa" y "Después de la auditoría, avanzá directamente con la
implementación", publicación incluida. Es la frase explícita que pide
`specs/README.md`; por eso esta spec se escribió y se implementó en el mismo
trabajo.

**Absorbe a la spec 045** (motion del carrito, sin implementar): sus piezas
—calco que vuela, contador, hitos, tornasolado— son parte de esta.

---

## 1. Problema

La tienda vende un objeto físico que se despega, se pega, brilla y se dobla, y
en la pantalla es una imagen quieta. Agregar una calco casi no se siente, y
nadie puede ver su diseño puesto en algo antes de comprar.

## 2. Objetivo

Que mover, elegir y agregar calcos se sienta como tocar calcos de verdad, con
una identidad de movimiento propia, sin volver más lenta la tienda ni agregar
pasos a la compra.

## 3. Scope

Los 13 efectos del pedido, su configuración central, un laboratorio interno
(`/motion-lab`), los eventos que faltan y la verificación.

**Fuera de scope**: precios, promos, cupones, stock, envíos, medios de pago,
URLs, metadatos SEO, archivos de clientes y producción. Tampoco: hero del termo
en el Home, scroll fluido, Helvetica (decisiones ya cerradas).

## 4. Requisitos funcionales

| ID | Efecto | Qué tiene que pasar |
|---|---|---|
| RF-0 | Configuración | Duración, intensidad, desplazamiento, escala, rotación, profundidad, elasticidad, escalonado y encendido de cada efecto salen de UN archivo |
| RF-1 | Interactive Product Preview | En /personalizados y /negocio se ve el diseño subido (o uno de muestra) sobre termo, notebook, celular, botella, vaso, bolsa, caja y packaging, en proporción real; se mueve, cambia de tamaño y material y muestra la línea de corte. Dice "Simulación aproximada". El archivo original no se toca |
| RF-2 | Product Reveal | La misma calco pasa por: superficie lisa, diseño, contorno, vinilo, pegada. El CTA está a la vista todo el tiempo |
| RF-3 | Scroll-Driven | Seis momentos con las frases del pedido, reversible, sin secuestrar el scroll |
| RF-4 | Add to Cart | Una copia vuela hasta el carrito (o hasta su línea si el lateral se abre). El alta ocurre ANTES y no depende de la animación |
| RF-5 | 3D Hover | Hasta 6° y 8°, escala hasta 1,05, vuelve suave |
| RF-6 | Holographic | Solo donde se ofrece el material: el configurador de personalizados. Se puede comparar con los otros dos |
| RF-7 | Progress | El armador muestra cuántas van, cuánto falta, el ahorro y el próximo pack; celebra una vez al completar y deshace al quitar. La barra de envío gratis se anima |
| RF-8 | Morphing | Consumo: termo, notebook, celular, botella, valija. Negocio: bolsa, caja, vaso, packaging, pedido terminado |
| RF-9 | Kinetic Typography | "Personalizá tu…" y "Tu marca en cada…", con texto completo para lectores y buscadores, repeticiones limitadas y pausa |
| RF-10 | Parallax | Hero (desde 1280 px) y antes/después; más suave en celular. Las portadas de categoría ya tienen inclinación: no se suma otro efecto sobre el mismo elemento |
| RF-11 | Page Transitions | 250 a 450 ms, sin tocar URL, historial, "atrás" ni scroll. Nunca hacia o desde checkout y pago |
| RF-12 | Magnetic | Solo CTA destacados, 8 px como máximo, con el área de clic quieta |
| RF-13 | Sticker Peel | Nivel 1 en el catálogo, nivel 2 con arrastre en la ficha, nivel 3 en las demos |
| RF-14 | Motion Lab | Los 13 con demo, reproducir, reiniciar, intensidad, velocidad, vista, encendido y secuencia. No existe en producción |

## 5. Requisitos no funcionales

- LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1; ninguna página peor que hoy fuera de
  la variación normal de la medición.
- Sin dependencias nuevas.
- Con movimiento reducido no hay desplazamientos: se ve el estado final.
- Teclado, foco visible, áreas de 44 px, pausa en lo que se mueve solo.
- Nada corre fuera de pantalla ni con la pestaña oculta.

## 6. Reglas de negocio

- Todo número sale de `config/pricing.js` y `config/site.js`.
- El tornasolado se ofrece desde 100 calcos y con recargo: donde se muestra el
  efecto se muestra también esa condición.
- La celebración de compra aparece solo con el pago aprobado.

## 7. Edge cases

| Caso | Qué pasa |
|---|---|
| Varios toques seguidos en "+" | Cada uno suma; vuelan como máximo 4 copias a la vez |
| El navegador no soporta la transición | La página cambia como siempre |
| Imagen que no se puede leer (AI, PDF) | No hay simulador para ese archivo; el resto sigue igual |
| Diseño sin transparencia | Se simula con borde recto, sin inventar un contorno |
| `/pago-exitoso` abierto a mano | Sin celebración |
| Celular limitado o ahorro de datos | Versión simple, sin capas extra |

## 8. Analytics necesarios

Se reutiliza lo que ya existe y se suma solo lo que falta (dos eventos para lo
mismo partirían la serie):

| Pedido | Evento |
|---|---|
| `pack_started` | ya existe: `pack_builder_start` |
| `pack_completed` | ya existe |
| `shipping_benefit_reached` | ya existe: `promo_unlock` con `promo: envio_gratis` |
| `product_preview_interaction` | nuevo: superficie elegida o calco movida |
| `material_preview` | nuevo: material mirado en el comparador |
| `product_size_change` | nuevo: tamaño cambiado desde el simulador |
| `sticker_peel_interaction` | nuevo: despegó la punta en la ficha |
| `pack_progress` | nuevo: 25, 50 y 75 % |

Ninguno sale por movimiento de puntero, ninguno lleva nombre de archivo ni datos
de la persona.
