# Tasks — Ventas por WhatsApp: bot que toma el pedido y planchas listas para imprimir

| | |
|---|---|
| **Spec** | `049-ventas-por-whatsapp` |
| **Design** | [`design.md`](design.md) |
| **Estado** | `NO INICIADA` |

---

## ⛔ Antes de tocar una sola línea

**La existencia de esta lista no autoriza a ejecutarla.**

La implementación arranca solo cuando Mariano dice *"Implementá la spec 049"*.
Ver [`specs/README.md`](../README.md). Se puede pedir por etapa: *"Implementá la
Etapa 1 de la spec 049"* autoriza solo las fases 0 y 1.

- [ ] Los tres documentos anteriores están completos
- [ ] Mariano respondió P-1 a P-7 (o "Acepto todas")
- [ ] Mariano aprobó el diseño
- [ ] **Mariano pidió explícitamente la implementación**

---

## Cómo usar esta lista

- Los pasos van **en orden**. Cada uno deja el repo en un estado coherente.
- **Tres lugares:** 🛒 tienda (`epicalcos-ecommerce`), 🗂️ CRM (`epicalcos-app`),
  🖨️ armador (`epicalcos-app/tools/planchas`, corre en la Mac).
- Lo marcado 👤 lo hace **Mariano** (cuentas, pagos, aprobaciones de Meta). Nadie
  más crea cuentas ni carga credenciales.
- **Sin refactors de oportunidad** (`CLAUDE.md` regla 8): lo que aparezca fuera
  de scope se anota en *Hallazgos*.
- Si una task resulta estar mal planteada, **se para y se avisa**.

---

## Fase 0 — Preparación

- [ ] **0.1** 🛒 Worktree propio de la tienda desde `origin/main` (rama
      `feat/049-ventas-por-whatsapp`), con `node_modules` enlazado al de la carpeta
      principal
  - *Verificación*: `git branch --show-current` no dice `main` y la carpeta
    principal sigue en su rama, con su WIP intacto
- [ ] **0.2** 🗂️ Worktree propio del CRM desde `origin/main` (rama
      `feat/049-whatsapp`). **No** se toca la carpeta del CRM, que tiene otra rama
      abierta con cambios sin commitear
  - *Verificación*: `git -C ~/Documents/Mariano/epicalcos-app status` igual que
    antes de empezar
- [ ] **0.3** 🛒🗂️ Suites en verde antes de cambiar nada
  ```bash
  npm test              # tienda, desde la raíz
  npm run verify        # CRM
  ```
  - *Verificación*: se anota el número de tests de cada una
- [ ] **0.4** Releer `lib/pricing.js` (tienda), `services/orders.ts`,
      `services/files.ts`, `webhooks-website-order.ts`, `websiteOrderCustomer.ts`,
      `shared/automations.ts` y `_shared/router.ts` (CRM)
  - *Verificación*: sé qué hace cada uno y por qué

---

## Fase M — Trámites de Mariano 👤 (en paralelo con la Fase 1)

Meta tarda días en aprobar. Conviene arrancar apenas se apruebe la spec.

- [ ] **M.1** 👤 Verificación del negocio en Meta Business Suite (si no está hecha)
- [ ] **M.2** 👤 Elegir el proveedor de P-1, crear la cuenta y conectar el número
      **en modo coexistencia** desde la app de WhatsApp Business del celular
  - *Verificación*: el proveedor muestra el número conectado y los chats siguen
    llegando al celular
- [ ] **M.3** 👤 Crear en Mercado Pago una **aplicación nueva** ("EPICALCOS
      WhatsApp") en la misma cuenta. Cargar su webhook (URL de §4.2) y guardar el
      token y la firma secreta en las variables del CRM
  - *Verificación*: la aplicación aparece en "Tus integraciones" con su webhook
- [ ] **M.4** 👤 Crear la clave de la API de Anthropic para el CRM y cargarla en
      Netlify (`ANTHROPIC_API_KEY`). Opcional: `ant auth login` en la Mac para el
      modo manual del armador
- [ ] **M.5** 👤 Pedir la aprobación de la plantilla `pago_confirmado` (categoría
      utilidad). El texto lo propone la Fase 5
- [ ] **M.6** 👤 Si hay una plancha ya enviada a la imprenta, pasarla (P-5)

---

## Fase 1 — 🖨️ Armador de planchas, modo manual (Etapa 1)

- [ ] **1.1** Estructura de `tools/planchas/`, `requirements.txt`, venv en
      `~/.epicalcos-planchas/venv`, `config.example.toml` con los valores de P-5
  - *Verificación*: `planchas probar` corre en la Mac y deja un PDF
- [ ] **1.2** `medida.py`: recorte al contenido, medida a 300 DPI, resolución
      efectiva
  - *Verificación*: test con imágenes de 200, 354 y 2.000 px
- [ ] **1.3** `fondo.py`: transparente → nada; liso → relleno desde los bordes;
      complejo → `rembg` (`isnet-general-use`)
  - *Verificación*: `tests/test_fondo.py` (el blanco de adentro de la "O" queda)
- [ ] **1.4** `corte.py`: silueta, cuadrado y círculo
  - *Verificación*: `tests/test_corte.py`
- [ ] **1.5** `acomodar.py`: reparto en hojas con rotación
  - *Verificación*: `tests/test_acomodar.py` (24 de 6 cm y 54 de 4 cm por hoja de 43×30)
- [ ] **1.6** `pdf.py`: una página por hoja, tamaño exacto, corte en tinta plana
      en sobreimpresión, vista previa PNG por hoja
  - *Verificación*: `tests/test_pdf.py` y el PDF abierto en Illustrator o Acrobat
    muestra la tinta `CutContour` en la lista de separaciones
- [ ] **1.7** Modo manual: `planchas armar <carpeta>` con subcarpetas
      `<tamaño> <material> <corte> x<cantidad>` (ej. `6cm vinilo silueta x25`) y
      carpeta `Entrada/` que se procesa cuando lleva 2 minutos sin cambios
  - *Verificación*: una carpeta de prueba termina en `Listas/` con originales,
    sin fondo, vista previa, PDF y reporte
- [ ] **1.8** `revision.py`: revisión con Claude si hay credenciales; sin ellas,
      decide por los bordes
  - *Verificación*: corre con y sin credenciales
- [ ] **1.9** Agente de launchd + aviso de macOS + README de instalación
  - *Verificación*: después de reiniciar la Mac, una carpeta nueva en `Entrada/`
    se procesa sola
- [ ] **1.10** 👤 Prueba real: Mariano manda un PDF del armador a la imprenta
  - *Verificación*: las calcos salen cortadas donde corresponde. Si no, se ajusta
    `config.toml` y se repite

---

## Fase 2 — 🛒 Cotización en la tienda

- [ ] **2.1** `lib/cotizacionWhatsapp.js` (puro) según §4.1
- [ ] **2.2** `cotizacionWhatsapp.test.js` **antes** de la function: la grilla de §9
  - *Verificación*: el test falla sin 2.1 y pasa con 2.1
- [ ] **2.3** `netlify/functions/cotizar-whatsapp.js`: firma, topes, sin CORS
  - *Verificación*: tests de firma ausente, vieja e inválida, y de body grande
- [ ] **2.4** Párrafo de privacidad en `routes/legal/Privacidad.jsx`
  - *Verificación*: se lee a 375 px; menciona el asistente automático y a Meta,
    el proveedor, Anthropic y Mercado Pago
- [ ] **2.5** Suite completa en verde
  ```bash
  npm test
  ```
- [ ] **2.6** 👤 `COTIZAR_WHATSAPP_SECRET` en Netlify de la tienda **y** del CRM

---

## Fase 3 — 🗂️ CRM: datos y webhook (bot apagado)

- [ ] **3.1** Leer la documentación del proveedor de P-1: firma del webhook, rutas
      para enviar y para bajar archivos, ecos de la app (`smb_message_echoes`)
  - *Verificación*: queda escrito en `docs/website-integration.md` (o un doc nuevo
    de WhatsApp) antes de escribir código
- [ ] **3.2** Resolver cómo se declara la function de fondo en el runtime v2 (ver
      `design.md` §11)
  - *Verificación*: una function de prueba corre más de 30 s en el deploy de
    preview
- [ ] **3.3** `schema.ts`: 3 tablas y enums → `npm run db:generate` →
      revisar el SQL → `npm run migrations:lock`
  - *Verificación*: la migración es un archivo nuevo, generado, y los tests de
    integración levantan con ella
- [ ] **3.4** `shared/whatsappDraft.ts` + su test
- [ ] **3.5** `webhooks-whatsapp.ts`: `GET` de verificación, `POST` con firma,
      Zod, guardado idempotente, ecos
  - *Verificación*: `tests/unit/whatsappWebhook.test.ts`
- [ ] **3.6** `whatsapp-repaso.ts` programada
- [ ] **3.7** Redirects de los webhooks en `netlify.toml` del CRM
- [ ] **3.8** 👤 Conectar la URL del webhook en el proveedor, con
      `WHATSAPP_BOT_ENABLED` **sin cargar**
  - *Verificación*: un mensaje real al número aparece en la tabla y **nadie le
    contesta**

---

## Fase 4 — 🗂️ CRM: el turno y Claude

- [ ] **4.1** `cloudApi.ts`: texto, botones, plantilla, baja de archivos
- [ ] **4.2** `conversation.ts`: alta, estado, lock, topes
- [ ] **4.3** `imageReview.ts`: resolución + Claude con salida estructurada
- [ ] **4.4** `prompt.ts`: reglas de negocio y de copy de `requirements.md` §9,
      RF-B2 a RF-B5. Ningún precio escrito en el prompt: los da la herramienta
  - *Verificación*: un test frena en el prompt "archivo perfecto", "boceto",
    "vista previa" sin la condición de 100 o más, y cualquier código de cupón
- [ ] **4.5** `assistant.ts`: request según §4.3 (modelo por variable, effort
      `low`, `strict: true`, `fallbacks: 'default'`, caché del sistema), loop de
      hasta 6 vueltas, manejo de `refusal`
- [ ] **4.6** `tools.ts`: `guardar_datos_pedido`, `cotizar` (contra la tienda),
      `pasar_a_mariano`. `confirmar_pedido` queda para la Fase 5
- [ ] **4.7** `whatsapp-turno-background.ts` completo
  - *Verificación*: `tests/integration/whatsappTurno.test.ts` (sin la parte del
    pedido)

---

## Fase 5 — 🗂️ CRM: pedido y pago

- [ ] **5.1** `confirmar_pedido`: cliente, `createOrder` con `source: 'whatsapp'`,
      filas de `files`, botones, 100 o más según P-4
  - *Verificación*: test de integración (un solo pedido; sin botón de pago no
    crea; con cotización vieja no crea; 66 con relleno lo cierra el bot)
- [ ] **5.2** `mercadopago.ts`: preferencia con `external_reference` = id del
      pedido, `metadata.origen = 'whatsapp'` y `notification_url` al CRM;
      consulta del pago; `x-signature`
- [ ] **5.3** `webhooks-mercadopago-whatsapp.ts`: registra el cobro con el
      servicio de pagos (bruto y comisión, como `registerWebsitePayment`), mensaje
      al cliente o plantilla si pasaron 24 horas, trabajo de planchas
  - *Verificación*: `tests/unit/mercadopagoWhatsapp.test.ts`
- [ ] **5.4** ⚠️ **Verificación de aislamiento:** con la aplicación del CRM, crear
      una preferencia de prueba y pagarla con el monto mínimo (👤 lo paga Mariano)
  - *Verificación*: en los logs de `mercadopago-webhook` de la **tienda** no
    aparece ese pago, no hay fila nueva en Notion ni mail de pedido, y el CRM
    tiene **un** pedido pagado con origen WhatsApp. **Si la tienda lo recibió**:
    parar, avisar a Mariano y aplicar la contingencia del `design.md` §2 (corte
    por `metadata.origen` con su test) antes de seguir
- [ ] **5.5** Comprobantes de transferencia: adjunto `payment_receipt` + tarea
- [ ] **5.6** Texto propuesto de la plantilla `pago_confirmado` para M.5

---

## Fase 6 — 🗂️ CRM: pase a Mariano y pantalla

- [ ] **6.1** Evento `whatsapp.handoff` con su receta `create_task`
      (`shared/automations.ts`) + `docs/AUTOMATIONS.md`
- [ ] **6.2** Ecos: si Mariano escribe desde el celular, la conversación pasa a
      `human` (`mariano_escribio`); vuelve sola según P-7
- [ ] **6.3** Permisos `whatsapp:read` / `whatsapp:write` completos
  - *Verificación*: el test de contrato de permisos pasa
- [ ] **6.4** `whatsapp.ts` + pantalla de conversaciones (carga, error y vacío) +
      botón "Armar planchas ahora" en el pedido
  - *Verificación*: test de componente; se usa a 375 px

---

## Fase 7 — 🖨️ Armador conectado al CRM

- [ ] **7.1** `planchas.ts` (CRM) + `services/planchas.ts` según §4.6
  - *Verificación*: `tests/integration/planchasApi.test.ts`
- [ ] **7.2** `crm.py` + `planchas trabajar` toma trabajos, sube el PDF, marca error
  - *Verificación*: un pedido de prueba pagado termina con su `print_file` en el
    CRM y su carpeta en `Listas/`
- [ ] **7.3** 👤 `PLANCHAS_WORKER_SECRET` en el CRM y en `~/.epicalcos-planchas/.env`

---

## Fase 8 — Encendido gradual

- [ ] **8.1** `npm run verify` (CRM) y `npm test` (tienda) en verde
- [ ] **8.2** Deploy del CRM. Deploy de la tienda (⚠️ push a `main` = producción)
- [ ] **8.3** 👤 `WHATSAPP_NUMEROS_PRUEBA` con el celular de Mariano y uno más +
      `WHATSAPP_BOT_ENABLED=1`
  - *Verificación*: conversaciones completas de `acceptance.md` §1 desde esos
    números; los demás clientes no reciben respuestas del bot
- [ ] **8.4** 👤 Mariano decide abrirlo a todos: se borra `WHATSAPP_NUMEROS_PRUEBA`
- [ ] **8.5** Una semana después: costo real de Claude por conversación y por
      pedido pagado, para cerrar P-2

---

## Fase 9 — Documentación

- [ ] **9.1** 🛒 `docs/integrations.md` y `docs/architecture.md`: la function y su
      secreto
- [ ] **9.2** 🗂️ `docs/DATABASE_SCHEMA.md`, `docs/PERMISSIONS.md`,
      `docs/AUTOMATIONS.md`, doc de WhatsApp, `docs/CHANGELOG.md`
- [ ] **9.3** 🖨️ `tools/planchas/README.md`: instalación, carpetas, cómo cambiar
      `config.toml`
- [ ] **9.4** Comentarios del **por qué** en el código, con la densidad de cada repo

---

## Fase 10 — Cierre

- [ ] **10.1** Validar contra `acceptance.md`, punto por punto
- [ ] **10.2** Reportar lo que quedó fuera de scope y los hallazgos
- [ ] **10.3** Commit + push de cada repo (⚠️ push a `main` de la tienda = deploy)
- [ ] **10.4** Marcar esta spec como `DONE`

---

## Hallazgos fuera de scope

| Hallazgo | Archivo | Propuesta |
|---|---|---|
| Las compras de WhatsApp no llegan a Meta como conversión | — | Mandar `Purchase` por la API de conversiones con `action_source: business_messaging` desde el CRM, en otra spec |
| Varias planchas de pedidos distintos podrían juntarse para aprovechar el vinilo | — | Mejora del armador, en otra spec |

---

## Bitácora

| Fecha | Qué cambió respecto al diseño | Motivo |
|---|---|---|
