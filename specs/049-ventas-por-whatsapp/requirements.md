# Requirements — Ventas por WhatsApp: bot que toma el pedido y planchas listas para imprimir

| | |
|---|---|
| **Spec** | `049-ventas-por-whatsapp` |
| **Estado** | `READY FOR REVIEW` — ⛔ **no autoriza la implementación** |
| **Fecha** | 16/12/2026 |
| **Autor** | Claude (redacción), a partir de un pedido de Mariano del 15/12/2026 |
| **Dónde vive** | Casi todo en el **CRM** (`epicalcos-app`) y en un programa que corre en la Mac de Mariano. La tienda suma **una sola** pieza: una cotización de solo lectura que usa sus mismas reglas de precio |

> **Este documento define QUÉ debe suceder, no CÓMO.**
> Nada de nombres de archivo, funciones ni librerías: eso va en `design.md`.

---

## 0. Decisiones

### Ya tomadas

| # | Decisión | Fecha |
|---|---|---|
| D-1 | **Bot propio dentro del CRM.** Se descartaron una plataforma de chatbots con Make (abono en dólares, flujos rígidos, precios cargados a mano en otro lado) y un bot dentro de la tienda (cada cambio sale a producción y un error podría frenar el checkout de la web) | 16/12/2026 |
| D-2 | **La línea de corte la manda Mariano en el PDF.** La imprenta corta siguiendo ese contorno, así que el PDF tiene que traerlo | 16/12/2026 |
| D-3 | **Mariano revisa cada PDF y lo manda él a la imprenta.** Nada sale solo hacia la imprenta | 15/12/2026 |

### Las que tiene que tomar Mariano

Cada una tiene una recomendación. Con "Acepto todas" la spec queda lista para
aprobar tal como está escrita. Si alguna cambia, se reescriben los cuatro
documentos **antes** de implementar.

#### P-1 — ¿Cómo se conecta el número de WhatsApp?

Para que el bot y vos atiendan **el mismo número** (y vos sigas contestando desde
la app del celular) hace falta el modo "coexistencia" de Meta. Meta solo lo
habilita a través de un proveedor oficial o de una app aprobada por Meta.

| Opción | Qué pasa |
|---|---|
| **A. Proveedor oficial que solo hace de conexión** (360dialog, Telnyx u otro con coexistencia) ← *recomendada* | Mismo número, mismo celular. El bot es nuestro: el proveedor solo pasa los mensajes. Tiene un costo mensual por número (a confirmar al elegir proveedor). Es lo más rápido de poner en marcha |
| B. Registrarnos nosotros como proveedor tecnológico de Meta | Sin abono, pero Meta tiene que revisar y aprobar la app. Puede llevar semanas y no está claro que Meta deje conectar el número propio así |
| C. Número nuevo solo para el bot | Lo más simple y sin abono. Pero la web, Instagram y los clientes tienen el número de siempre, y las ventas quedan repartidas en dos chats |

Con cualquiera, WhatsApp Web o la app de escritorio pueden desvincularse al
conectar. El celular principal sigue andando.

#### P-2 — ¿Qué modelo de Claude atiende?

| Opción | Qué pasa |
|---|---|
| **A. Claude Opus 5.5** ← *recomendada para arrancar* | El de mejor criterio para conversar, entender pedidos escritos a mano y saber cuándo pasarte el chat. Estimado: del orden de USD 0,10 a 0,30 por conversación de venta completa |
| B. Claude Haiku 5.5 | Unas 40 veces más barato (menos de un centavo de dólar por conversación). Entiende bien, pero tiene menos criterio en los casos raros |

La recomendación es arrancar con A, medir el costo real del primer mes y decidir.
Cambiar de modelo es cambiar una variable de configuración.

#### P-3 — ¿Qué vende el bot solo y qué te pasa?

| Pedido | Recomendación |
|---|---|
| Calcos personalizadas con imágenes del cliente, de 4 o 6 cm, de 10 a 99 calcos | **El bot lo cierra solo**: cotiza, toma los datos, crea el pedido y manda el link de pago o el alias |
| 100 calcos o más | Ver P-4 |
| De 9 cm | **Te pasa el chat.** La web lo manda a WhatsApp, pero no tiene precio cargado. Si lo definís, el bot lo cotiza también |
| Calcos del catálogo, Polaroid, tatuajes | **Manda el link de la web.** Ahí ya están el catálogo, los precios y el checkout |
| Cualquier cosa que no sepa contestar | **Te pasa el chat** |

#### P-4 — Pedidos de 100 calcos o más (los que llevan MUESTRA GRATIS)

| Opción | Qué pasa |
|---|---|
| **A. El bot toma todo y te pasa el chat antes de cobrar** ← *recomendada* | Cotiza, junta las imágenes y los datos y crea el pedido sin pago. Después te avisa: vos mandás la muestra digital y el cobro |
| B. El bot cobra y la muestra va después del pago | Más automático, pero si la muestra no convence, hay que devolver plata |

#### P-5 — Formato que pide la imprenta

Para copiar exacto el formato de la imprenta sirve una plancha que ya le hayas
mandado. Si no hay una a mano, se arranca con estos valores, que se cambian en
un archivo de configuración sin tocar código:

| Detalle | Valor inicial propuesto |
|---|---|
| Cómo se marca la línea de corte | Trazo fino en una tinta plana llamada `CutContour` |
| Separación entre el diseño y la línea de corte | 2 mm |
| Separación entre calcos | 3 mm |
| Margen de la hoja | 1 cm por lado |
| Marcas de registro | No se dibujan: las agrega el programa de la imprenta |
| Qué mide "6 cm" | La calco ya cortada, en su lado más largo |
| La plancha de DTF UV, ¿lleva línea de corte? | Sí, igual que el vinilo (a confirmar: en DTF UV a veces no hace falta) |
| Un PDF por pedido y por material, una página por hoja | Sí |

#### P-6 — ¿En qué plancha va el vinilo holográfico (tornasolado)?

Nombraste dos: **43×30 cm para vinilo blanco** y **100×58 cm para DTF UV**. El
tornasolado (solo con 100 calcos o más) no tiene una asignada.
**Recomendación:** la misma de 43×30 que el vinilo blanco, en un PDF aparte.

#### P-7 — Cuando contestás vos un chat, ¿cuándo vuelve el bot?

**Recomendación:** apenas escribís desde el celular, el bot se calla en ese chat.
Vuelve cuando lo devolvés desde el CRM, o solo, después de 24 horas sin mensajes
tuyos en ese chat.

---

## 1. Problema

Hoy una venta por WhatsApp se hace entera a mano:

- **Contestar lo mismo una y otra vez:** precios, tamaños, materiales, envío,
  plazos.
- **Pedir los datos de a uno** (nombre, mail, teléfono, dirección, localidad,
  provincia y código postal) y calcular el total con la escalera de packs a mano.
  Ahí se puede cotizar un número distinto del que cobra la web.
- **Pasar el pedido al CRM:** se carga en la pestaña PEDIDOS de la planilla y de
  ahí se sincroniza. Las imágenes del cliente no llegan al CRM.
- **Preparar la impresión:** guardar cada imagen, sacarle el fondo, acomodarla en
  una plancha a la medida correcta, repetirla las veces que corresponde, dibujar
  la línea de corte y exportar el PDF.

Mientras tanto, la web manda cada vez más gente a WhatsApp: el 9 cm se pide solo
por ahí desde la spec 047, el botón Cotizar ofrece WhatsApp (spec 031), y el
configurador de personalizados manda el archivo por WhatsApp cuando falla la
subida.

**Dato que falta:** cuántos pedidos por WhatsApp entran hoy por semana (ver §12).

---

## 2. Objetivo

Que una venta de calcos personalizadas por WhatsApp se cierre **sin que Mariano
tenga que escribir**. El cliente pregunta, manda sus imágenes, deja sus datos y
recibe el mismo total que le cobraría la web, con el link de pago o el alias. El
pedido aparece en el CRM con sus imágenes. Las planchas aparecen en la Mac,
listas para revisar y mandar a la imprenta.

**Cómo se sabrá que funcionó:**

- Los pedidos de WhatsApp entran al CRM con origen WhatsApp, los datos completos,
  las imágenes adjuntas y el PDF de planchas, sin carga manual.
- Ningún total que cotiza el bot es distinto del que cobraría la web por el mismo
  pedido.
- Mariano solo interviene en los chats que el bot le pasa.

---

## 3. Scope

Se entrega en **dos etapas**. La primera sirve sola y no depende de que Meta
apruebe nada.

### Etapa 1 — Armador de planchas (en la Mac)

- [ ] Toma imágenes de una carpeta, les saca el fondo y arma planchas en PDF con
      línea de corte, a la medida y en la cantidad pedidas
- [ ] Planchas de 43×30 cm para vinilo blanco y de 100×58 cm para DTF UV, todas
      las que hagan falta
- [ ] Sirve con imágenes guardadas a mano, antes de que exista el bot

### Etapa 2 — Bot de WhatsApp y CRM

- [ ] Respuestas automáticas sobre productos, precios, envíos y plazos, con las
      reglas vigentes de la web
- [ ] Toma de pedidos de calcos personalizadas, con las imágenes del cliente y sus
      datos de envío
- [ ] Revisión de cada imagen al llegar (si sirve para el tamaño pedido), con aviso
      al cliente mientras todavía está en el chat
- [ ] Cotización con las mismas reglas de precio y envío que la web
- [ ] Cobro por link de Mercado Pago o por transferencia (alias y CVU)
- [ ] Pedido en el CRM con origen WhatsApp, cliente, imágenes y estado de pago
- [ ] Pase del chat a Mariano, y vuelta al bot
- [ ] Pantalla en el CRM para ver las conversaciones y quién atiende cada una
- [ ] El armador de planchas toma solo los pedidos de WhatsApp del CRM y le devuelve
      el PDF
- [ ] La política de privacidad de la web menciona el asistente automático y a
      quién se le pasan los datos

---

## 4. Fuera de scope

- **Mandar el PDF a la imprenta.** Lo revisa y lo manda Mariano (D-3).
- **Juntar varios pedidos en una misma plancha** para aprovechar el vinilo. Cada
  pedido arma sus planchas. Queda como mejora posible.
- **Mensajes masivos o de marketing** por WhatsApp.
- **Calcos del catálogo, Polaroid y tatuajes por el bot:** el bot manda el link de
  la web (P-3).
- **Cupones y promos por el bot.** El bot nunca aplica ni menciona un código. Si
  hace falta un precio especial, el chat pasa a Mariano.
- **Cambiar precios, la escalera, el envío o el descuento por transferencia.** El
  bot usa los vigentes.
- **Avisos de despacho o seguimiento del envío** por WhatsApp.
- **Medir las ventas de WhatsApp en Meta Ads** (conversión del lado del servidor).
  Se anota como hallazgo.
- **Tocar el checkout de la web**, su carrito o su validación de precios.
- **Atender Instagram u otros canales.**

---

## 5. Usuarios afectados

| Usuario | Cómo lo afecta |
|---|---|
| Cliente que escribe por WhatsApp | Le contesta un asistente automático al instante, a cualquier hora. Puede pedir hablar con una persona en cualquier momento |
| Cliente que compra en la web | *No afectado* |
| Cliente que vuelve (carrito guardado) | *No afectado* |
| Mariano (operación) | Deja de cargar pedidos y armar planchas a mano. Atiende solo los chats que el bot le pasa. Revisa y manda PDFs |
| CRM | Nueva entrada de pedidos (WhatsApp), conversaciones, imágenes y PDFs |
| Mercado Pago | Recibe preferencias de pago creadas por el CRM, con la misma cuenta |
| Meta (WhatsApp) | El número pasa a estar conectado a la API oficial |
| Tienda (epicalcos.com) | Suma una cotización de solo lectura. No cambia nada de lo que ve ni paga un cliente de la web |

---

## 6. User stories

- **US-1** — Como cliente, quiero preguntar precios y plazos por WhatsApp y que me
  contesten al instante, para decidir sin esperar.
- **US-2** — Como cliente, quiero mandar mis imágenes por el chat y saber en el
  momento si sirven, para no enterarme días después de que hay que repetirlas.
- **US-3** — Como cliente, quiero ver el resumen con el total antes de confirmar,
  para saber exactamente qué pago.
- **US-4** — Como cliente, quiero pagar con Mercado Pago o por transferencia sin
  salir del chat, para terminar rápido.
- **US-5** — Como cliente, quiero poder hablar con una persona cuando quiera, para
  no quedar atrapado con un bot.
- **US-6** — Como Mariano, quiero que cada pedido de WhatsApp aparezca en el CRM con
  todos sus datos e imágenes, para no cargarlo a mano.
- **US-7** — Como Mariano, quiero que las planchas aparezcan armadas en mi
  computadora, para solo revisarlas y mandarlas a la imprenta.
- **US-8** — Como Mariano, quiero que el bot me pase los chats que no sabe resolver
  y se calle cuando contesto yo, para no pisarnos.
- **US-9** — Como Mariano, quiero armar planchas con imágenes que guardo a mano,
  para usar el armador antes de que esté el bot.

---

## 7. Requisitos funcionales

### Armador de planchas (Etapa 1)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-L1 | Toma las imágenes de un pedido (de una carpeta o del CRM) y le saca el fondo a cada una. Si la imagen ya viene sin fondo, la deja como está | 🔴 must |
| RF-L2 | Deja cada diseño en la medida pedida (4, 6 o 9 cm), medida según P-5 | 🔴 must |
| RF-L3 | Dibuja la línea de corte de cada calco según el corte pedido: silueta (siguiendo el contorno), cuadrado o círculo, a la separación de P-5 | 🔴 must |
| RF-L4 | Repite cada diseño la cantidad de veces pedida y acomoda las copias en hojas de 43×30 cm (vinilo blanco) o de 100×58 cm (DTF UV), aprovechando el espacio. Si no entran en una hoja, usa todas las que hagan falta | 🔴 must |
| RF-L5 | Guarda un PDF por pedido y por material, con una página por hoja, a tamaño real | 🔴 must |
| RF-L6 | Junto al PDF guarda los originales, las imágenes sin fondo y una vista previa de cada hoja, en una carpeta por pedido con el número y el nombre del cliente | 🔴 must |
| RF-L7 | Avisa en la Mac cuando las planchas de un pedido están listas, con cuántas hojas salieron | 🟡 should |
| RF-L8 | Arma planchas a partir de una carpeta armada a mano (imágenes + medida, material, corte y cantidad), sin bot ni CRM | 🔴 must |
| RF-L9 | Si una imagen no tiene resolución para la medida pedida, o el fondo no se pudo sacar bien, la plancha igual se arma y el aviso lo dice con nombre de archivo | 🔴 must |

### Conversación (Etapa 2)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-B1 | Todo mensaje que llega al número de EPICALCOS recibe respuesta, salvo en los chats que atiende Mariano | 🔴 must |
| RF-B2 | En el primer mensaje de cada conversación, el bot se presenta como asistente automático de EPICALCOS y dice cómo hablar con una persona | 🔴 must |
| RF-B3 | Contesta sobre productos, tamaños, materiales, cortes, precios, envíos, plazos y formas de pago con las reglas vigentes de la web, sin inventar datos | 🔴 must |
| RF-B4 | Solo habla de EPICALCOS. Ante otros temas, lo dice y vuelve al pedido | 🔴 must |
| RF-B5 | Escribe como la marca: castellano rioplatense, mensajes cortos, ortografía de la RAE, y respeta las reglas de copy de §9 | 🔴 must |
| RF-B6 | Entiende pedidos escritos libremente ("quiero 50 de mi logo en 6 cm") y pregunta solo lo que falta | 🔴 must |
| RF-B7 | Si el cliente manda un audio, el bot le pide que lo escriba | 🟡 should |

### Pedido y pago (Etapa 2)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-P1 | Junta por pedido: diseños (imágenes), cantidad de cada uno, tamaño, material y corte | 🔴 must |
| RF-P2 | Junta del cliente: nombre y apellido, email, teléfono, forma de entrega (envío o retiro en Rosario) y, si es envío, dirección, localidad, provincia y código postal | 🔴 must |
| RF-P3 | El teléfono se propone desde el número de WhatsApp y el cliente lo confirma o lo cambia | 🟡 should |
| RF-P4 | Si el cliente ya compró antes, ofrece los datos guardados para confirmarlos en lugar de pedirlos de nuevo | 🟡 should |
| RF-P5 | Antes de confirmar, muestra un resumen con diseños, cantidades, tamaño, material, corte, entrega, envío y total, **con el total por Mercado Pago y por transferencia**. El cliente confirma eligiendo cómo paga | 🔴 must |
| RF-P6 | Todo total que muestra el bot sale de las mismas reglas de precio y envío que la web. El bot nunca calcula ni escribe un precio por su cuenta | 🔴 must |
| RF-P7 | Si el pedido no llega al mínimo de 10 calcos, lo dice y no lo cotiza. Si conviene el pack siguiente, avisa que se suman calcos sorpresa, igual que la web | 🔴 must |
| RF-P8 | Al confirmar, crea el pedido en el CRM sin pagar, con origen WhatsApp, y le pasa al cliente el número de pedido | 🔴 must |
| RF-P9 | Si elige Mercado Pago, le manda un link de pago por el total exacto del pedido | 🔴 must |
| RF-P10 | Si elige transferencia, le manda alias, CVU y titular con el total con descuento, y le pide el comprobante | 🔴 must |
| RF-P11 | Cuando Mercado Pago confirma el pago, el pedido queda pagado en el CRM solo y el cliente recibe un mensaje de confirmación | 🔴 must |
| RF-P12 | Cuando el cliente manda un comprobante de transferencia, queda adjunto al pedido y Mariano recibe una tarea para confirmar el pago. El bot nunca marca pagado un pedido por un comprobante | 🔴 must |
| RF-P13 | Los pedidos de 100 calcos o más siguen P-4 | 🔴 must |

### Imágenes (Etapa 2)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-I1 | Cada imagen que manda el cliente se guarda en el CRM en su calidad original | 🔴 must |
| RF-I2 | Al llegar, cada imagen se revisa: si tiene resolución para el tamaño pedido, si trae más de un diseño y si tiene un fondo para sacar. Si algo falla, el bot se lo dice al cliente en ese momento y le pide otra | 🔴 must |
| RF-I3 | El bot le pide al cliente que mande las imágenes como archivo (documento), porque WhatsApp comprime las fotos | 🟡 should |
| RF-I4 | El bot nunca promete una vista previa en pedidos de menos de 100 calcos (§9) | 🔴 must |

### Pase a Mariano (Etapa 2)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-H1 | El chat pasa a Mariano cuando el cliente pide hablar con una persona, en los casos de P-3 y P-4, o cuando el bot no sabe qué contestar | 🔴 must |
| RF-H2 | Al pasarlo, el bot le avisa al cliente que le va a contestar alguien del equipo, sin prometer un horario, y deja de contestar en ese chat | 🔴 must |
| RF-H3 | Mariano recibe una tarea en el CRM con el motivo y un resumen de lo hablado | 🔴 must |
| RF-H4 | Si Mariano contesta desde el celular, el bot se calla en ese chat (P-7) | 🔴 must |
| RF-H5 | Mariano puede devolverle un chat al bot desde el CRM | 🔴 must |
| RF-H6 | Si el bot falla (Claude, Meta o el CRM no responden), le dice al cliente que le van a contestar a la brevedad y el chat pasa a Mariano | 🔴 must |

### CRM (Etapa 2)

| ID | Requisito | Prioridad |
|---|---|---|
| RF-C1 | El pedido de WhatsApp aparece en la lista de pedidos del CRM como cualquier otro, con origen WhatsApp | 🔴 must |
| RF-C2 | El cliente se crea o se actualiza con todos los datos de RF-P2. Si ya existía (mismo teléfono o mail), se usa ese | 🔴 must |
| RF-C3 | Las imágenes del cliente y el PDF de planchas quedan adjuntos al pedido | 🔴 must |
| RF-C4 | Hay una pantalla con las conversaciones de WhatsApp: quién atiende cada una (bot o Mariano), el último mensaje, el pedido asociado y lo hablado | 🔴 must |
| RF-C5 | El armador de planchas toma solo los pedidos de WhatsApp con imágenes y sube el PDF al pedido cuando termina | 🔴 must |

---

## 8. Requisitos no funcionales

| ID | Requisito | Criterio |
|---|---|---|
| RNF-1 | **La tienda no corre riesgo** | Nada de esta spec cambia lo que ve o paga un cliente de la web. La única pieza nueva en la tienda no escribe nada y no se usa desde el navegador |
| RNF-2 | **Respuesta rápida** | El bot contesta en menos de 15 segundos en el 90 % de los mensajes |
| RNF-3 | **Mensajes duplicados** | Si Meta o Mercado Pago avisan dos veces lo mismo, no se duplica ni una respuesta, ni un pedido, ni un pago |
| RNF-4 | **Seguridad** | Todo lo que llega de Meta, de Mercado Pago y del armador de planchas se verifica con firma. Ningún secreto vive en el código ni en el navegador |
| RNF-5 | **Privacidad** | Ningún registro de errores guarda el texto de un mensaje, un dato personal o una imagen. Solo se le pasan a terceros los datos que hacen falta para atender |
| RNF-6 | **Costo acotado** | Hay un tope diario de uso de Claude y un tope de mensajes por conversación. Si se pasan, el chat pasa a Mariano en lugar de seguir gastando |
| RNF-7 | **La Mac puede estar apagada** | El bot y el CRM funcionan con la Mac apagada. Al prenderla, el armador procesa lo que quedó pendiente |
| RNF-8 | **Sin dependencias en la tienda** | La tienda no suma ninguna librería. Las del CRM y la Mac se justifican en `design.md` |
| RNF-9 | **El texto del cliente no manda** | Lo que escribe un cliente no puede cambiar precios, dar descuentos, saltear pasos ni hacer que el bot hable de otra cosa |

---

## 9. Reglas de negocio

| Regla | Ref. | ¿Se modifica? |
|---|---|---|
| Escalera de packs: el precio por calco sale del total del pedido; mínimo 10 calcos; relleno sorpresa | `business-rules.md` §1 | no |
| 4 y 6 cm al mismo precio; 9 cm solo por WhatsApp y hoy sin precio | `business-rules.md` §1 | no |
| Tornasolado: +$200 por calco y solo con 100 calcos o más | `business-rules.md` §1 | no |
| Transferencia: 10 % desde $29.900 de productos a precio de vidriera; no toca el envío | `business-rules.md` §2 | no |
| Envío: Rosario $4.500, ciudades próximas $6.500, resto del país $8.500; gratis solo por umbral (Rosario $35.000, país $55.000); retiro en Rosario gratis | `business-rules.md` §5 | no |
| Plazos de entrega (Rosario 2 a 3 días hábiles, interior 5 a 7, ya con la producción); de 3 a 5 días hábiles de producción en pedidos de 100 o más | `business-rules.md` §5 (Plazos), spec 031 | no |
| **Copy:** sin vista previa ni boceto en pedidos de menos de 100, y no se menciona; con 100 o más, MUESTRA GRATIS aclarando que es digital | `business-rules.md` §5 (Vista previa), spec 031 | no |
| **Copy:** nunca "archivo perfecto" ni frases que siembren dudas sobre el archivo | spec 023 | no |
| **Copy:** ningún cupón se publica; el bot no menciona códigos | `business-rules.md` §2 (Cupones) | no |
| Se revisa cada archivo antes de producir y se avisa por WhatsApp si hay un problema | política publicada | no |

⚠️ **Camino de precios:**

- [ ] Requiere cambio espejado en `pricing.js` de los dos lados → **no**
- [ ] Requiere cambio espejado en el envío → **no**
- [x] Requiere test nuevo → **sí**: la cotización del bot tiene que dar
      exactamente lo que cobraría el checkout de la web, para cada cantidad,
      tamaño, material, zona y forma de pago

---

## 10. Edge cases

| Caso | Comportamiento esperado |
|---|---|
| El cliente manda varias imágenes y varios mensajes seguidos | Se responden juntos en un solo turno, no uno por mensaje |
| Imagen chica para el tamaño pedido | El bot lo dice y pide una más grande. Si no hay otra, ofrece un tamaño menor o pasar el chat |
| Imagen con varios diseños juntos | El bot pregunta si es un diseño o hay que separarlos. Si hay que separarlos, pasa el chat |
| El cliente manda una foto comprimida | Se avisa una sola vez que conviene mandarla como documento |
| Menos de 10 calcos | No se cotiza; se explica el mínimo |
| 66 a 99 calcos (conviene el x100) | Se avisa del relleno sorpresa con el mismo criterio que la web |
| Tornasolado con menos de 100 | Se explica que va desde 100 y se ofrece vinilo blanco o DTF UV |
| El cliente cambia el pedido después de confirmar y antes de pagar | Se actualiza el mismo pedido y se genera un link nuevo; el viejo deja de valer |
| Paga después de las 24 horas del último mensaje | El pedido se marca pagado igual; la confirmación sale con un mensaje aprobado por Meta |
| Pago de Mercado Pago rechazado | El pedido sigue sin pagar y el bot ofrece reintentar o transferir |
| Comprobante con un monto distinto del total | Igual queda adjunto, la tarea de Mariano lo marca |
| El cliente escribe mientras Mariano atiende el chat | El bot no contesta. El mensaje queda en la conversación del CRM |
| El cliente insulta o intenta que el bot haga otra cosa | El bot no cambia sus reglas; si sigue, pasa el chat |
| Precios cambian en la web mientras hay pedidos sin pagar | Los pedidos ya creados mantienen su total. Lo nuevo se cotiza con lo vigente |
| La cotización de la tienda no responde | El bot no inventa un total: avisa y pasa el chat |
| Claude, Meta o el CRM caídos | RF-H6 |
| Mercado Pago avisa el mismo pago dos veces | Un solo pago registrado y un solo mensaje al cliente |
| La Mac estuvo apagada | Al prenderla se arman los pendientes, del más viejo al más nuevo |
| El fondo no se puede sacar bien (foto con mucho detalle) | La plancha se arma y el aviso lo marca para que Mariano lo revise |
| El cliente manda un archivo que no es imagen (PDF, SVG, AI) | Se guarda en el pedido; el bot avisa que ese diseño lo revisa alguien del equipo; no entra en la plancha automática |
| Pedido de 66 a 99 calcos que se completa a 100 con sorpresas | Lo cierra el bot: "100 o más" (P-4) cuenta las calcos pedidas, sin las sorpresas |
| Diseño con piezas separadas (letras sueltas) en corte silueta | La línea de corte las rodea a todas juntas y el aviso lo marca |
| El cliente pide un cupón o un descuento | El bot no lo aplica. Si insiste, pasa el chat |

---

## 11. Analytics necesarios

Estas ventas no pasan por el navegador, así que no hay eventos de GA4 ni del
Pixel. Se miden en el CRM.

### Qué se registra

| Dato | Cuándo |
|---|---|
| Conversación iniciada | Primer mensaje de un número en 24 horas |
| Cotización mostrada | El bot muestra un resumen con total |
| Pedido creado | El cliente confirma el resumen |
| Pedido pagado | Mercado Pago confirma, o Mariano confirma una transferencia |
| Chat pasado a Mariano | Con el motivo |
| Imagen rechazada | Con el motivo (resolución, varios diseños, otro) |
| Costo de Claude | Por conversación y por día |

### Qué se quiere poder responder

- ¿Cuántas conversaciones terminan en pedido, y cuántas en pago?
- ¿Cuántos chats tiene que tomar Mariano, y por qué?
- ¿Cuánto cuesta el bot por pedido pagado?
- ¿Cuánto tarda en contestar?

**Hallazgo fuera de scope:** mandarle a Meta la compra de WhatsApp como
conversión del lado del servidor ayudaría a medir los anuncios que llevan a
WhatsApp. Se propone aparte.

---

## 12. Preguntas abiertas

- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Cuántos pedidos por WhatsApp entran hoy
      por semana. Sirve para estimar el costo mensual de Claude y elegir P-2.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Precio del 9 cm. Mientras no exista, el
      9 cm pasa a Mariano (P-3).
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Las decisiones P-1 a P-7.
