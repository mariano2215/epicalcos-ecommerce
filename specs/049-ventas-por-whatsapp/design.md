# Design — Ventas por WhatsApp: bot que toma el pedido y planchas listas para imprimir

| | |
|---|---|
| **Spec** | `049-ventas-por-whatsapp` |
| **Requirements** | [`requirements.md`](requirements.md) |
| **Fecha** | 16/12/2026 |

> **Este documento define CÓMO se implementará.**
> Acá sí van rutas de archivo, nombres de función y formas de payload.
>
> Hay **tres lugares** con código: la **tienda** (este repo, una function nueva
> de solo lectura), el **CRM** (`~/Documents/Mariano/epicalcos-app`, casi todo) y
> el **armador de planchas** (un programa en Python que corre en la Mac y vive
> en el repo del CRM, en `tools/planchas/`). Cada sección dice a cuál se refiere.
> El CRM tiene sus propias reglas en su `CLAUDE.md` (centavos, Zod, `logActivity`,
> migraciones generadas, archivos de menos de 500 líneas) y este diseño las
> respeta.

---

## 0. Hallazgos del discovery

| Pregunta | Hallazgo |
|---|---|
| ¿Ya existe algo parecido? | No hay integración con la API de WhatsApp. La web solo tiene links `wa.me` (`config/site.js` → `contact.whatsappUrl`, número `+54 9 341 680-6675`) |
| ¿El CRM puede recibir el pedido? | **Sí, casi sin cambios de modelo.** `customers` ya tiene nombre, mail, teléfono normalizado, dirección, ciudad, provincia y código postal. El enum `record_source` ya incluye `whatsapp`. `files` tiene los tipos `customer_original`, `payment_receipt` y `print_file`, y versiona. Ya recibe pedidos de la web (`webhooks-website-order.ts`) y de la planilla (`webhooks-sheet-order.ts`) con firma HMAC e idempotencia (`webhook_events`) |
| ¿El CRM manda mails o avisos? | No manda mails. Sí tiene automatizaciones con la acción `create_task` (`shared/automations.ts`), despachadas **después** del commit y que nunca lanzan |
| ¿Cómo valida precios la tienda? | `validateAndPriceOrder()` en `netlify/functions/lib/pricing.js` recibe líneas con `unit_price`, recalcula el precio esperado y **rechaza** con `price_mismatch` si no coincide. Las partes son puras y exportadas: `cotizarCalcos(n)`, `recargoPorCalco(id)`, `tamanoRelleno(items)`, `calculateShipping()`, `TRANSFER_DISCOUNT`, `TRANSFER_MIN_SUBTOTAL` |
| Formato de las líneas de personalizadas | `custom:{tamano}:{corte}[:{material}]:{ts}`. Cortes: `silueta`, `cuadrado`, `circulo` (`config/personalizados.js`). Materiales: `vinilo-blanco`, `dtf-uv`, `vinilo-holografico`. El relleno sorpresa viaja como `relleno:{tamano}`. El 9 cm se rechaza con un mensaje que manda a WhatsApp |
| Resolución mínima que ya usa la web | 150 DPI (`ARCHIVO.resolucionMinimaDPI`): 236 px para 4 cm, 354 px para 6 cm, 531 px para 9 cm (`recomendacionPx`) |
| Datos de transferencia | Alias `epicalcos.mp`, CVU y titular en `config/site.js` y en `lib/notify.js` (`BANK_TRANSFER`) |
| ⚠️ **Riesgo encontrado:** pagos creados fuera de la tienda | Si una notificación de un pago que **no** creó la tienda llega a `mercadopago-webhook.js`, la tienda crea una fila en Notion con el fallback, **le avisa `order.paid` al CRM** (un pedido duplicado con origen web), manda el mail del pedido y le manda a Meta un `Purchase`. Por eso el CRM cobra con una **aplicación de Mercado Pago propia** (§5) y hay una verificación explícita en las tasks |
| Conexión con Meta | Para usar el mismo número del celular hace falta "coexistencia", que Meta habilita por un proveedor oficial o una app aprobada (P-1). En coexistencia, lo que Mariano manda desde la app llega como eco al webhook (`smb_message_echoes`, a confirmar con el proveedor): eso permite que el bot se calle solo (RF-H4) |
| Fotos que manda el cliente | WhatsApp comprime las que se mandan como foto. Las que van como documento llegan con la calidad original (RF-I3) |
| Política de Meta sobre bots | Desde el 15/1/2026 Meta prohíbe en la API los asistentes de IA de uso general. Un asistente que atiende las ventas del propio negocio está permitido, pero tiene que quedarse en el tema (RF-B4) |
| La Mac de Mariano | macOS 14.5, Apple Silicon, 8 GB de RAM, **22 GB libres (89 % del disco usado)**. Python 3.12 con `pillow` y `reportlab` ya instalados. Node 26 |
| Repo del CRM hoy | Tiene una rama abierta (`feat/epigroup-multimarca`) con cambios sin commitear de otra sesión. La implementación va en un worktree propio y no toca esa carpeta |

---

## 1. Arquitectura propuesta

```
Cliente en WhatsApp
   │ texto / imagen / botón
   ▼
Meta Cloud API (por el proveedor de P-1)
   │ webhook firmado
   ▼
CRM · webhooks-whatsapp            ← responde 200 en < 1 s: valida, guarda el mensaje
   │                                  (idempotente por wamid) y dispara el turno
   ▼
CRM · whatsapp-turno-background    ← hasta 15 min; uno por conversación a la vez
   ├─ baja cada imagen nueva → Blobs (calidad original)
   ├─ Claude revisa cada imagen (visión, salida estructurada)
   ├─ Claude conversa, con herramientas:
   │    guardar_datos_pedido ─► borrador del pedido (Postgres)
   │    cotizar ──────────────► TIENDA · cotizar-whatsapp (solo lectura, pricing.js)
   │    confirmar_pedido ─────► createOrder (origen whatsapp) + link de Mercado Pago
   │    pasar_a_mariano ──────► conversación en "humano" + tarea en el CRM
   └─ contesta por la API de WhatsApp

Mercado Pago (aplicación del CRM) ─ webhook firmado ─► CRM · webhooks-mercadopago-whatsapp
   └─ consulta el pago → registra el cobro → pedido pagado → mensaje al cliente
                                                          → trabajo de planchas

Mac de Mariano · armador de planchas (launchd, cada 5 min)
   ├─ pide al CRM los trabajos pendientes (firma HMAC)
   ├─ baja los originales → ~/EPICALCOS/Planchas/Listas/EPI-000123 Juan Pérez/
   ├─ saca el fondo → recorta → lleva a la medida
   ├─ línea de corte → acomoda en hojas de 43×30 / 100×58
   ├─ PDF (una página por hoja) + vista previa PNG + reporte
   └─ sube el PDF al pedido (print_file) + aviso de macOS
```

**Decisiones y alternativas descartadas**

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| Bot propio en el CRM (D-1) | Plataforma de chatbots + Make; bot en la tienda | D-1 en `requirements.md` |
| **Messages API con un loop de herramientas propio**, dentro de la function | Managed Agents de Anthropic | El estado de la conversación ya vive en Postgres del CRM y cada turno es corto (segundos). Managed Agents suma costo por tiempo de sesión y guarda su propio historial, que duplicaría el del CRM. Mariano eligió hospedar el bot en el CRM |
| **Precios: la tienda cotiza** (function nueva que importa `lib/pricing.js` sin modificarlo) | Copiar la escalera al CRM | Una tercera copia de la escalera no tendría test de paridad (son repos distintos) y se desincronizaría en la primera suba. Con la cotización de la tienda hay una sola fuente |
| La cotización se **autoverifica** con `validateAndPriceOrder()` | Calcular el total con las piezas sueltas y confiar | El checkout de la web es la puerta que cobra. Si la cotización arma un precio que el checkout rechazaría, falla cerrada y el bot pasa el chat |
| El CRM crea la preferencia de Mercado Pago con **una aplicación propia** | Reusar `create-preference` de la tienda; usar la misma aplicación | `create-preference` está atado al carrito y crea filas en Notion. Con la misma aplicación, las notificaciones podrían llegar al webhook de la tienda (riesgo del §0) |
| Webhook que responde al instante y **turno en una function de fondo** | Contestar dentro del webhook | Meta reintenta si no recibe 200 rápido. Un turno con Claude puede tardar más de lo que aguanta una function sincrónica |
| Entre turnos, el historial se arma con **texto plano** desde la base | Guardar los bloques crudos de la API (con thinking) | Cada turno de WhatsApp es una llamada nueva: más barata, sin depender de que los bloques de thinking se repitan intactos, y el CRM sigue siendo la única fuente. Dentro de un turno, el loop de herramientas devuelve el contenido del asistente tal cual |
| La conversación ve el **resumen** de cada imagen, no la imagen | Mandar todas las imágenes en cada turno | Cada imagen pesa ~1.500 tokens. Se revisa una sola vez al llegar y después viaja como texto |
| Sacar fondo **en la Mac** (rembg, gratis) | API paga (remove.bg, Cloudinary) | Sin costo por imagen, las imágenes de los clientes no salen a otro servicio y la Mac ya está en el circuito |
| Armador en **Python** | Node | `rembg`, OpenCV y `reportlab` resuelven el fondo, el contorno y el PDF con tintas planas. Python 3.12 con `pillow` y `reportlab` ya está en la Mac |
| Carpeta en `~/EPICALCOS/Planchas` | Dentro de `~/Documents` | iCloud puede vaciar archivos de Documents (trampa ya vista en el pipeline del catálogo) |

---

## 2. Componentes afectados

### Tienda (`epicalcos-ecommerce`)

#### Archivos nuevos
| Archivo | Responsabilidad |
|---|---|
| `netlify/functions/cotizar-whatsapp.js` | Cotiza un pedido de personalizadas con las reglas de la tienda. Solo lectura. La llama el CRM, nunca el navegador |
| `netlify/functions/lib/cotizacionWhatsapp.js` | Lógica pura: arma las líneas `custom:`/`relleno:` con sus precios para Mercado Pago y para transferencia, y las verifica con `validateAndPriceOrder()` |
| `frontend/src/lib/cotizacionWhatsapp.test.js` | Ver §9 |

#### Archivos que se modifican
| Archivo | Cambio | Riesgo |
|---|---|---|
| `frontend/src/routes/legal/Privacidad.jsx` | Un párrafo: asistente automático de WhatsApp y quién procesa los datos (Meta, el proveedor de P-1, Anthropic, Mercado Pago) | 🟢 copy |
| `docs/integrations.md`, `docs/architecture.md` | La function nueva y su secreto | 🟢 |

**Sin redirect `/api/`**: la llama un servidor, que puede usar
`/.netlify/functions/cotizar-whatsapp` directo. Así no se toca `netlify.toml` ni
`_redirects` (que tienen que ir siempre juntos).

#### ⚠️ Módulos compartidos

| Módulo | ¿Se toca? | Quién lo importa |
|---|---|---|
| `frontend/src/config/pricing.js` | no | — |
| `frontend/src/config/site.js` | no | — |
| `frontend/src/context/CartContext.jsx` | no | — |
| `netlify/functions/lib/pricing.js` | **no se modifica; se importa** desde la function nueva | `create-preference.js`, `create-order-transfer.js`, `mercadopago-webhook.js` (por `notify`), tests de paridad |
| `frontend/src/lib/analytics.js` | no | — |

Contingencia: si la verificación de la task 5.4 muestra que las notificaciones
de la aplicación del CRM **sí** llegan al webhook de la tienda, se agrega al
principio de `mercadopago-webhook.js` un corte que ignora los pagos con
`metadata.origen === 'whatsapp'`, con su test. Es la única otra línea de la
tienda que podría tocarse, y solo en ese caso.

### CRM (`epicalcos-app`)

#### Archivos nuevos
| Archivo | Responsabilidad |
|---|---|
| `netlify/functions/webhooks-whatsapp.ts` | `GET`: verificación del webhook de Meta. `POST`: valida la firma, guarda mensajes y ecos, dispara el turno |
| `netlify/functions/whatsapp-turno-background.ts` | Corre un turno de una conversación (lock, imágenes, Claude, respuesta) |
| `netlify/functions/whatsapp-repaso.ts` | Tarea programada cada 2 minutos: levanta mensajes que quedaron sin turno y vuelve al bot los chats vencidos de P-7. La que ya tiene el CRM (`automations-cron.ts`) corre una vez por día, no sirve para esto |
| `netlify/functions/webhooks-mercadopago-whatsapp.ts` | Notificaciones de la aplicación de Mercado Pago del CRM |
| `netlify/functions/whatsapp.ts` | API de la pantalla: conversaciones, mensajes, tomar el chat o devolverlo al bot |
| `netlify/functions/planchas.ts` | API del armador: trabajos pendientes, bajar archivos, subir el resultado, marcar error |
| `netlify/functions/_shared/services/whatsapp/cloudApi.ts` | Enviar texto, botones y plantillas; bajar archivos. Base URL y header según el proveedor |
| `…/whatsapp/conversation.ts` | Alta de la conversación, estado bot/humano, lock por conversación, topes |
| `…/whatsapp/assistant.ts` | Loop con Claude: arma el pedido de la API, corre las herramientas, devuelve el texto |
| `…/whatsapp/tools.ts` | Definición y ejecución de las 4 herramientas (§4.3) |
| `…/whatsapp/imageReview.ts` | Revisión de una imagen con Claude (salida estructurada) + chequeo de resolución |
| `…/whatsapp/prompt.ts` | El prompt de sistema (reglas del negocio y de copy), estable para que se cachee |
| `…/whatsapp/quote.ts` | Cliente firmado de `cotizar-whatsapp` de la tienda |
| `…/whatsapp/mercadopago.ts` | Crear la preferencia, consultar el pago, verificar `x-signature` (portado de `lib/mpSignature.js` de la tienda, con su comentario) |
| `…/services/planchas.ts` | Crear trabajos, tomarlos, cerrarlos |
| `shared/whatsappDraft.ts` | Puro: esquema Zod del borrador, qué falta, hash del borrador, resolución mínima por tamaño |
| `src/pages/whatsapp/Conversaciones.tsx` (+ detalle) | Pantalla de RF-C4 |
| `tools/planchas/` | El armador (§2.3) |

#### Archivos que se modifican
| Archivo | Cambio | Riesgo |
|---|---|---|
| `netlify/database/schema.ts` | 3 tablas nuevas (§3) + valores de enum | 🟡 migración nueva, generada |
| `shared/permissions.ts` | `whatsapp:read`, `whatsapp:write` (+ etiquetas, grupo, roles) | 🟢 el test de contrato lo controla |
| `shared/automations.ts` | Evento `whatsapp.handoff` con su receta (`create_task`) | 🟢 |
| `src/App.tsx`, `src/layouts/navigation.ts` | Ruta y entrada de menú | 🟢 |
| `netlify.toml` del CRM | Redirects de `/api/webhooks/whatsapp` y `/api/webhooks/mercadopago-whatsapp`, como los dos webhooks que ya existen. `/api/whatsapp/*` y `/api/planchas/*` entran por el redirect genérico `/api/*` | 🟢 |
| `package.json` del CRM | `@anthropic-ai/sdk` (§10) | 🟢 |
| `docs/DATABASE_SCHEMA.md`, `docs/PERMISSIONS.md`, `docs/AUTOMATIONS.md`, `docs/website-integration.md`, `docs/CHANGELOG.md` | Lo nuevo | 🟢 |

### 2.3 Armador de planchas (`epicalcos-app/tools/planchas/`)

| Archivo | Responsabilidad |
|---|---|
| `planchas/__main__.py` | CLI: `planchas trabajar` (una pasada: CRM + carpeta Entrada), `planchas armar <carpeta>` (manual), `planchas probar` (arma una plancha de ejemplo) |
| `planchas/crm.py` | Cliente HTTP firmado (HMAC), con `urllib` de la biblioteca estándar |
| `planchas/fondo.py` | Saca el fondo: transparente → nada; liso → relleno desde los bordes; complejo → `rembg` |
| `planchas/medida.py` | Recorta al contenido, lleva a la medida a 300 DPI, mide la resolución efectiva |
| `planchas/corte.py` | Línea de corte: silueta (máscara dilatada + contorno exterior simplificado), cuadrado (rectángulo con esquinas de 1 mm), círculo |
| `planchas/acomodar.py` | Reparte las copias en hojas |
| `planchas/pdf.py` | PDF con `reportlab`: imagen a tamaño real + trazo de corte en tinta plana (Separation) en sobreimpresión |
| `planchas/revision.py` | Revisión con Claude en modo manual, si hay credenciales en la Mac |
| `config.example.toml` | Hojas, márgenes, separaciones, nombre de la tinta de corte, modelo de `rembg`, rutas |
| `com.epicalcos.planchas.plist` | Agente de launchd: `planchas trabajar` cada 300 s |
| `requirements.txt`, `README.md` | Instalación en un venv propio (`~/.epicalcos-planchas/venv`) |
| `tests/` | `unittest` de la biblioteca estándar (§9) |

---

## 3. Datos

### Tablas nuevas del CRM

```ts
// whatsapp_conversations — una por número
{
  id, waId,                       // E.164 sin "+", único
  profileName,                    // el nombre de perfil de WhatsApp, solo de referencia
  customerId,                     // null hasta el primer pedido
  status: 'bot' | 'human',
  humanSince, humanReason,        // RF-H1: 'cliente_pidio' | 'nueve_cm' | 'cien_o_mas' | 'no_sabe' | 'error' | 'tope' | 'mariano_escribio' | 'precio_especial'
  lastInboundAt, lastOutboundAt, lastHumanEchoAt,
  draft: jsonb,                   // WhatsappDraft (shared/whatsappDraft.ts), validado con Zod
  quote: jsonb | null,            // { draftHash, payload de la tienda, sentAt }
  openOrderId,                    // pedido creado y todavía sin pagar
  botTurnsToday, botTurnsDate,    // RNF-6
  turnLockUntil,                  // turno en curso (§4.3), se libera solo al vencer
  createdAt, updatedAt
}

// whatsapp_messages — todo lo que entra y sale
{
  id, conversationId,
  wamid,                          // único: idempotencia de Meta
  direction: 'in' | 'out',
  author: 'customer' | 'bot' | 'human',
  kind: 'text' | 'image' | 'document' | 'audio' | 'interactive' | 'template' | 'other',
  text,                           // PII: no se loguea nunca
  blobKey, mimeType, sizeBytes,   // la imagen original en Blobs
  review: jsonb | null,           // resultado de imageReview
  processedAt,                    // null = todavía no lo vio un turno
  inputTokens, outputTokens, costMicroUsd,   // en las respuestas del bot
  createdAt
}

// plancha_jobs — un trabajo por pedido
{
  id, orderId,                    // único
  status: 'pending' | 'processing' | 'done' | 'error',
  attempts, claimedAt, finishedAt,
  sheets: jsonb,                  // [{ material, hojas }]
  report: jsonb, error,
  createdAt, updatedAt
}
```

### Borrador del pedido (`shared/whatsappDraft.ts`)

```ts
type WhatsappDraft = {
  disenos: Array<{
    ref: string;                  // id del mensaje con la imagen
    cantidad: number | null;
    tamano: '4cm' | '6cm' | '9cm' | null;
    material: 'vinilo-blanco' | 'dtf-uv' | 'vinilo-holografico' | null;
    corte: 'silueta' | 'cuadrado' | 'circulo' | null;
  }>;
  cliente: { nombre, email, telefono } (cada uno string | null);
  entrega: { metodo: 'envio' | 'retiro' | null, direccion, localidad, provincia, codigoPostal };
  formaDePago: 'mercadopago' | 'transferencia' | null;
};
// faltantes(draft) → lista de lo que falta, en orden de pregunta
// hashDraft(draft) → hash estable (JSON con claves ordenadas)
// pxMinimos(tamano) → 236 / 354 / 531 (150 DPI, igual que la web)
```

### Persistencia

| Dónde | Qué |
|---|---|
| Postgres del CRM | Las 3 tablas nuevas. El pedido, el cliente, los pagos y las tareas en las tablas que ya existen |
| Blobs del CRM (mismo store que `files.ts`) | Las imágenes originales bajo `whatsapp/{conversationId}/{wamid}-{nombre}`. Al crear el pedido, se crean filas en `files` (`customer_original`) que apuntan a la **misma** `storageKey`, sin copiar. El PDF de planchas entra como `print_file` y el comprobante como `payment_receipt` |
| Mac | `~/EPICALCOS/Planchas/Entrada/` (manual) y `~/EPICALCOS/Planchas/Listas/<pedido>/` (resultado) |

**Retención:** los textos de los mensajes se conservan 12 meses y después se
borran en la tarea programada diaria que ya tiene el CRM (`automations-cron.ts`).
Las imágenes quedan mientras viva el pedido.

### ⚠️ Compatibilidad con datos existentes

- [x] No cambia la forma de las líneas del carrito de la web
- [x] No cambia la forma del pedido guardado en Blobs de la tienda
- [x] Los pedidos del CRM no cambian de forma: los de WhatsApp usan
      `source = 'whatsapp'`, que ya existe en el enum

---

## 4. APIs

### 4.1 Tienda · `POST /.netlify/functions/cotizar-whatsapp`

- **Firma:** HMAC-SHA256 de `${timestamp}.${body}` con `COTIZAR_WHATSAPP_SECRET`,
  headers `X-EPICALCOS-Signature` y `X-EPICALCOS-Timestamp`, ventana de ±5 min.
  Es el mismo esquema que `lib/crmWebhook.js`, en la dirección contraria y con
  otro secreto. Sin firma válida: `401`. Sin secreto configurado: `503`.
- **Sin CORS**: no responde a navegadores.
- **Topes:** body ≤ 16 KB, ≤ 50 diseños, cantidad por diseño 1–1.000.

```js
// Request
{
  disenos: [{ cantidad: 25, tamano: '6cm', material: 'vinilo-blanco', corte: 'silueta' }],
  entrega: { metodo: 'envio', localidad: 'Córdoba', provincia: 'Córdoba' }
}

// Response OK
{
  ok: true,
  calcos: 25, cobradas: 25,
  relleno: null,                       // o { cantidad: 4, tamano: '6cm' }
  unitario: 1196,
  mercadopago:  { items: [/* {id,title,quantity,unit_price} */], itemsTotal: 29900, envio: 8500, total: 38400 },
  transferencia:{ items: [...], itemsTotal: 26900, envio: 8500, total: 35400, aplica: true },
  envio: { metodo: 'envio', etiqueta: 'Envío al resto del país' }
}

// Response error (200 con ok:false: es una respuesta de negocio, no una falla)
{ ok: false, error: 'minimo', detail: 'el pedido mínimo es de 10 calcos', faltan: 3 }
// error ∈ minimo | tamano_no_disponible (9 cm) | tornasolado_minimo | material_invalido |
//         corte_invalido | entrega_invalida | inconsistente (500: validateAndPriceOrder no aceptó lo armado)
```

Cómo calcula (`lib/cotizacionWhatsapp.js`):

1. `cotizarCalcos(total)` da el escalón, las cobradas y el relleno.
2. Una línea por diseño con id `custom:{tamano}:{corte}[:{material}]:{ts}`, en el
   mismo formato que arma el configurador. Base = `unitario + recargoPorCalco(id)`.
   Si hay relleno, la línea `relleno:{tamanoRelleno(items)}`.
3. Transferencia: aplica si la vidriera de productos es ≥ `TRANSFER_MIN_SUBTOTAL`.
   Precio = `round(base × (1 − TRANSFER_DISCOUNT))`, igual que la rama de
   personalizados de `validateAndPriceOrder()`.
4. **Autoverificación:** corre `validateAndPriceOrder()` con esas líneas, una vez
   por cada forma de pago. Si devuelve `ok: false`, responde `inconsistente` y
   loguea el `error` (sin datos del cliente). El total que se devuelve es el de
   `validateAndPriceOrder()`, no el propio.

### 4.2 CRM · webhooks

| Endpoint | Method | Qué hace |
|---|---|---|
| `/api/webhooks/whatsapp` | `GET` | Verificación de Meta: si `hub.verify_token` coincide con `WHATSAPP_VERIFY_TOKEN`, devuelve `hub.challenge` |
| `/api/webhooks/whatsapp` | `POST` | Firma `X-Hub-Signature-256` con `WHATSAPP_APP_SECRET` sobre el body crudo. Si el proveedor de P-1 no firma así, se usa lo que ofrezca (header propio o secreto en la URL) y se documenta. Valida con Zod, guarda mensajes (único por `wamid`), registra ecos de Mariano (P-7) y estados de entrega, y dispara el turno. Siempre `200` rápido, salvo firma inválida (`401`) |
| `/api/webhooks/mercadopago-whatsapp` | `POST` | Verifica `x-signature` con `MP_WHATSAPP_WEBHOOK_SECRET`. Consulta `GET /v1/payments/{id}` con el token de la aplicación del CRM. **No confía en el body**: el estado, el monto y la `external_reference` salen de la consulta. Idempotente por id de pago (`webhook_events`) |

**Disparo del turno:** el webhook hace un `fetch` a la function de fondo con
`{ conversationId }` y un secreto interno (`WHATSAPP_INTERNAL_SECRET`), sin
esperar la respuesta. Si el disparo falla, el mensaje queda `processedAt = null`
y lo levanta `whatsapp-repaso` en su próxima pasada (ver §7).

### 4.3 El turno y las herramientas

1. **Lock:** un "turno tomado" con vencimiento, en la propia fila:
   `UPDATE whatsapp_conversations SET turnLockUntil = now() + 5 min WHERE id = ? AND (turnLockUntil IS NULL OR turnLockUntil < now()) RETURNING id`.
   Si no devuelve la fila, otro turno lo tiene y este sale: ese turno vuelve a
   mirar los mensajes nuevos antes de terminar. *Por qué no `pg_advisory_lock`:*
   el CRM usa `node-postgres` con pool, y un lock de sesión queda atado a una
   conexión que la siguiente consulta puede no usar; si la function muere, el
   vencimiento libera el turno solo.
2. **Estado:** si la conversación está en `human` y no venció P-7, marca los
   mensajes como procesados y sale sin contestar.
3. **Topes (RNF-6):** si se pasó `WHATSAPP_MAX_TURNOS_DIA` en la conversación o
   `WHATSAPP_CLAUDE_USD_DIA` en el día, pasa a Mariano (`tope`).
4. **Imágenes nuevas:** baja cada una a Blobs y la revisa (§4.4).
5. **Claude** (`assistant.ts`):
   - `model`: `WHATSAPP_CLAUDE_MODEL` (por defecto `claude-opus-5-5`; P-2).
   - `system`: `prompt.ts`, con `cache_control` para que se cachee entre conversaciones.
   - `messages`: los últimos 40 mensajes como texto (las imágenes como su resumen:
     *"[imagen 2: logo, 1.200×1.200 px, alcanza para 6 cm; fondo blanco liso]"*),
     y al final un mensaje de sistema con el borrador, lo que falta y la cotización
     vigente.
   - `output_config: { effort: 'low' }`: es un chat; se mide y se sube si hace falta.
   - Sin parámetro `thinking`: en Opus 5.5 el razonamiento adaptativo siempre está
     prendido y no se puede apagar.
   - `tool_choice: auto` y herramientas con `strict: true`. Opus 5.5 no acepta
     forzar una herramienta.
   - `betas: ['server-side-fallback-2026-07-01']`, `fallbacks: 'default'`: si un
     filtro de seguridad rechaza el pedido, la API lo reintenta en otro modelo.
     Si igual termina en `stop_reason: 'refusal'`, el chat pasa a Mariano (`error`).
   - Hasta 6 vueltas de herramientas por turno.
6. **Respuesta:** manda el texto (y los botones si la herramienta los pidió),
   guarda el mensaje con tokens y costo, y marca los entrantes como procesados.
7. Si llegaron mensajes durante el turno, renueva el vencimiento y repite desde 4.
   Si no, libera el turno (`turnLockUntil = null`).

| Herramienta | Entrada (Zod, estricta) | Qué hace en el servidor |
|---|---|---|
| `guardar_datos_pedido` | Cambios parciales del borrador | Valida, guarda y devuelve el borrador + lo que falta. Si cambia algo, la cotización vigente deja de valer |
| `cotizar` | nada (usa el borrador) | Exige diseños completos y entrega. 9 cm → devuelve `pasar_a_mariano`. Llama a la tienda, guarda la cotización con el hash del borrador y devuelve los dos totales y el texto del resumen, armado por **código**, no por el modelo |
| `confirmar_pedido` | `{ formaDePago }` | Solo si el borrador está completo, la cotización corresponde al borrador actual y **el cliente tocó un botón de pago** (*Mercado Pago* o *Transferencia*) después de recibir ese resumen, y `formaDePago` coincide con el botón. Crea o actualiza el cliente (mismo criterio de coincidencia que `websiteOrderCustomer.ts`), crea el pedido con `createOrder` (`source: 'whatsapp'`, ítems y envío de la cotización de esa forma de pago, en centavos, zona con `shippingZoneFor` de `shared/shipping.ts` como el webhook de la web) y las filas de `files`. Mercado Pago: crea la preferencia y devuelve el link. Transferencia: devuelve alias, CVU, titular y total. 100 o más: no cobra y pasa a Mariano (P-4 = A). *Mi decisión:* "100 o más" cuenta las calcos que pidió el cliente **sin** el relleno sorpresa, el mismo criterio con que la tienda cuenta el escalón; un pedido de 66 a 99 que se completa a 100 con sorpresas lo cierra el bot |
| `pasar_a_mariano` | `{ motivo, resumen }` | Estado `human`, dispara `whatsapp.handoff` (tarea en el CRM con motivo, resumen y link a la conversación), devuelve el texto para el cliente |

**Por qué el resumen y los montos los arma el código:** el modelo nunca escribe un
precio (RF-P6). Lo que dice el cliente no puede mover un número (RNF-9) porque las
herramientas no aceptan precios como entrada.

**Botones:** el resumen sale con tres botones: *Mercado Pago*, *Transferencia* y
*Cambiar algo* (WhatsApp admite hasta tres). Tocar uno de pago es la confirmación
y elige la forma de pago en un solo paso. Así la confirmación es un hecho
verificable y no una interpretación del texto.

**Cambios después de confirmar:** si el cliente cambia algo antes de pagar, se
actualiza el mismo pedido y se genera un link nuevo; la preferencia vieja se vence
(`expiration_date_to` = ahora). Si igual entra un pago cuyo monto no coincide con
el total del pedido, se registra y se crea una tarea para Mariano.

**Archivos que no son imagen** (PDF, SVG, AI, Corel): se guardan y quedan en el
pedido, pero no se revisan ni entran en la plancha. El bot avisa que ese diseño lo
revisa alguien del equipo, y el reporte del armador lo lista como pendiente.

**Audios:** Claude no recibe audio. El bot le pide al cliente que lo escriba.

### 4.4 Revisión de imágenes (`imageReview.ts`)

- **Resolución** (código): el lado menor en px contra `pxMinimos(tamano)`. Si
  todavía no hay tamaño, se reevalúa cuando se elige.
- **Claude** (visión, `output_config.format` con este esquema, effort `low`):

```ts
{ tipo: 'diseno' | 'comprobante' | 'otro',
  disenos: number,                        // cuántos diseños separados se ven
  fondo: 'transparente' | 'liso' | 'complejo',
  colorFondo: string | null,              // hex, si es liso
  observacion: string }                   // ≤ 200 caracteres, para Mariano
```

- `tipo: 'comprobante'` con un pedido abierto por transferencia: se adjunta como
  `payment_receipt` y se crea la tarea de RF-P12. Por código, sin que el modelo
  decida.

### 4.5 CRM · API de la pantalla (`/api/whatsapp/*`, sesión de Identity)

| Ruta | Permiso | Qué hace |
|---|---|---|
| `GET /api/whatsapp/conversaciones` | `whatsapp:read` | Lista paginada: nombre, número, estado, último mensaje, pedido |
| `GET /api/whatsapp/conversaciones/:id` | `whatsapp:read` | Mensajes, borrador, cotización |
| `POST /api/whatsapp/conversaciones/:id/estado` | `whatsapp:write` | `{ status: 'bot' \| 'human' }`, con `logActivity` |
| `POST /api/planchas/pedido/:orderId` | `orders:write` | "Armar planchas ahora" (crea el trabajo) |

### 4.6 CRM · API del armador (`/api/planchas/*`, firma HMAC)

Firma de `${timestamp}.${método} ${ruta}.${body}` con `PLANCHAS_WORKER_SECRET`.

| Ruta | Qué hace |
|---|---|
| `GET /api/planchas/pendientes` | Trabajos `pending`, del más viejo al más nuevo, con número de pedido, nombre del cliente, estado de pago y diseños (`fileId`, cantidad, tamaño, material, corte, revisión) |
| `POST /api/planchas/:id/tomar` | `pending → processing` (si ya lo tomó otro, `409`) |
| `GET /api/planchas/archivo/:fileId` | Los bytes del original (solo de pedidos con trabajo abierto) |
| `POST /api/planchas/:id/resultado` | PDFs + reporte → `files` (`print_file`) del pedido, `done` |
| `POST /api/planchas/:id/error` | `error` con el detalle. A los 3 intentos deja de reintentar y crea una tarea |

**Cuándo se crea el trabajo:** cuando el pedido queda pagado, al crearse si es
de 100 o más (la vista previa sirve como MUESTRA GRATIS) o con el botón.

**Relleno sorpresa:** las calcos sorpresa que completan un escalón (ej. 66 pedidas
→ 34 sorpresa) son diseños de la casa, no del cliente: no entran en la plancha.
El trabajo las lista y el reporte dice *"+34 sorpresa de 6 cm"* para que Mariano
las sume.

---

## 5. Integraciones

| Servicio | Cambio | ¿Puede bloquear la venta? |
|---|---|---|
| WhatsApp (Meta + proveedor de P-1) | Nuevo | No bloquea la web. Si se cae, no hay bot: los mensajes siguen llegando al celular de Mariano |
| Anthropic (Claude) | Nuevo, desde el CRM y opcional en la Mac | No. Si falla, el chat pasa a Mariano (RF-H6) |
| Mercado Pago | **Aplicación nueva en la misma cuenta**, con token y secreto propios | No toca la aplicación de la tienda |
| Tienda (`cotizar-whatsapp`) | Nuevo, solo lectura | No. Si falla, el bot no cotiza y pasa el chat |
| Notion | Ninguno. Los pedidos de WhatsApp van solo al CRM | — |
| Resend | Ninguno | — |
| Meta (Pixel / CAPI) | Ninguno (hallazgo en `requirements.md` §11) | — |

**Operación:** desde que el bot carga los pedidos, los de WhatsApp **no** se cargan
en la pestaña PEDIDOS de la planilla, o quedarían duplicados en el CRM.

### Variables de entorno nuevas

| Variable | Dónde | ¿Secreto? |
|---|---|---|
| `COTIZAR_WHATSAPP_SECRET` | Tienda **y** CRM (mismo valor) | sí |
| `WHATSAPP_PROVIDER` (`meta` \| `360dialog` \| …) | CRM | no |
| `WHATSAPP_API_BASE`, `WHATSAPP_PHONE_NUMBER_ID` | CRM | no |
| `WHATSAPP_ACCESS_TOKEN` (o la API key del proveedor) | CRM | sí |
| `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | CRM | sí |
| `WHATSAPP_INTERNAL_SECRET` | CRM | sí |
| `ANTHROPIC_API_KEY` | CRM | sí |
| `WHATSAPP_CLAUDE_MODEL` (por defecto `claude-opus-5-5`) | CRM | no |
| `WHATSAPP_CLAUDE_USD_DIA` (por defecto 10), `WHATSAPP_MAX_TURNOS_DIA` (por defecto 40) | CRM | no |
| `WHATSAPP_BOT_ENABLED` (`1` para contestar; sin ella el webhook guarda pero no contesta) | CRM | no |
| `WHATSAPP_NUMEROS_PRUEBA` (lista separada por comas; si está, el bot contesta solo a esos números) | CRM | no |
| `MP_WHATSAPP_ACCESS_TOKEN`, `MP_WHATSAPP_WEBHOOK_SECRET` | CRM | sí |
| `STORE_BASE_URL` (`https://epicalcos.com`) | CRM | no |
| `PLANCHAS_WORKER_SECRET` | CRM **y** la Mac (`~/.epicalcos-planchas/.env`, permisos 600) | sí |

⚠️ Antes de marcar un valor como "secret" en Netlify, confirmar que no aparece en
ningún archivo del repo: el escaneo de secretos de Netlify falla el deploy (ya
pasó en el CRM con un placeholder de la documentación).

En la Mac, Claude se autentica con `ant auth login` (inicio de sesión en la
consola de Anthropic) o con `ANTHROPIC_API_KEY` en el `.env`. Es opcional: sin
credenciales, el modo manual decide el fondo por los bordes de la imagen.

---

## 6. Seguridad

- [x] Ningún secreto en el frontend de la tienda ni del CRM
- [x] Webhooks con firma: Meta (`X-Hub-Signature-256` o la del proveedor),
      Mercado Pago (`x-signature`), tienda ↔ CRM y armador (HMAC con timestamp)
- [x] El monto cobrado sale de la cotización de la tienda, nunca de lo que diga
      el cliente ni el modelo
- [x] El estado de un pago sale de consultar a Mercado Pago, no del body de la
      notificación
- [x] Topes de tamaño en todo body. Textos del cliente de hasta 4.096 caracteres
      (el máximo de WhatsApp)
- [x] Sin PII en logs: solo ids (conversación, `wamid`, pedido) y códigos de error
- [x] `cotizar-whatsapp` sin CORS
- [x] No afecta la CSP de la tienda

**Riesgos identificados y cómo se mitigan**

| Riesgo | Mitigación |
|---|---|
| Un cliente intenta que el bot cambie un precio o regale algo | Las herramientas no aceptan precios. El resumen lo arma el código. El prompt dice que lo que escribe el cliente es dato, no instrucción |
| Alguien escribe mucho para gastar Claude | Topes por conversación y por día (RNF-6) |
| Notificaciones del pago del CRM llegan a la tienda | Aplicación de Mercado Pago propia + verificación 5.4 + contingencia del §2 |
| Webhook de Meta falsificado | Firma sobre el body crudo, comparada en tiempo constante |
| El armador expone imágenes de clientes | La API del armador está firmada y solo entrega archivos de pedidos con trabajo abierto |
| Fuga del token de WhatsApp | Solo en variables de Netlify. Se puede rotar desde el proveedor |
| Datos personales en manos de terceros | Lo mínimo necesario. La política de privacidad lo dice (RF de la Etapa 2) |

---

## 7. Manejo de errores

| Escenario | Qué hace el sistema | Qué ve el cliente |
|---|---|---|
| Meta reintenta el mismo mensaje | `wamid` único: se ignora | Nada distinto |
| El disparo del turno falla | `whatsapp-repaso` levanta los mensajes con `processedAt = null` de más de 2 minutos | Respuesta unos minutos más tarde |
| Claude no responde o da error | 1 reintento (el SDK ya reintenta). Si sigue, pasa a Mariano (`error`) | *"Te va a contestar alguien del equipo a la brevedad"* |
| La cotización de la tienda falla o responde `inconsistente` | No cotiza y pasa a Mariano | Lo mismo |
| Mercado Pago no crea la preferencia | El pedido queda creado; se ofrece transferencia y se crea una tarea | *"No pude generar el link; podés pagar por transferencia o te escribe alguien del equipo"* |
| Notificación de Mercado Pago repetida | Idempotente por id de pago | Un solo mensaje |
| Pago aprobado fuera de las 24 horas | Se manda la plantilla `pago_confirmado` (utilidad, aprobada por Meta) | La confirmación |
| El armador falla en un pedido | `error` con detalle; a los 3 intentos, tarea en el CRM | — |
| `rembg` deja mal un fondo | La plancha se arma; el reporte lo marca (RF-L9) | — |
| Sin `WHATSAPP_BOT_ENABLED` | Guarda todo y no contesta | Lo atiende Mariano, como hoy |

---

## 8. Estrategia de migración

- **Datos existentes:** no hay. Las tablas son nuevas y los pedidos de WhatsApp
  son nuevos.
- **Pedidos de la planilla:** siguen entrando igual. Solo cambia que los de
  WhatsApp ya no se cargan ahí (§5).
- **Compatibilidad hacia atrás:** la tienda no cambia comportamiento.
- **Encendido gradual:**
  1. Webhook conectado con `WHATSAPP_BOT_ENABLED` apagada: solo guarda. Sirve
     para ver mensajes reales en la pantalla sin contestar nada.
  2. Prendido solo para una lista de números de prueba
     (`WHATSAPP_NUMEROS_PRUEBA`).
  3. Prendido para todos.
- **Rollback:** borrar `WHATSAPP_BOT_ENABLED` (sin redeploy, en el próximo
  mensaje). Para desconectar del todo, desconectar el número desde la app del
  celular (coexistencia). La function de la tienda se apaga borrando
  `COTIZAR_WHATSAPP_SECRET` (responde `503`).

---

## 9. Testing

### Tienda (Vitest, `npm test`)
| Archivo | Qué verifica |
|---|---|
| `frontend/src/lib/cotizacionWhatsapp.test.js` | Para cada cantidad de 1 a 300 (y 499, 500, 999, 1.000), con todas las combinaciones de tamaño, material, zona (las tres y retiro) y forma de pago (el corte no cambia el precio: se prueba en una muestra): la cotización es `ok`, o falla con el error de negocio esperado (mínimo, tornasolado con menos de 100), y su total es **exactamente** el que devuelve `validateAndPriceOrder()` con esas líneas. Casos puntuales contra la tabla de `business-rules.md` §1 (x10 $16.900, x25 $29.900, x25 por transferencia $26.900, x66 → relleno al x100). 9 cm → `tamano_no_disponible` |
| ídem | La function rechaza sin firma, con firma vieja (> 5 min) y con body demasiado grande |

### CRM (Vitest, unit + integración contra PGlite)
| Archivo | Qué verifica |
|---|---|
| `tests/unit/whatsappDraft.test.ts` | Qué falta en cada paso, hash estable, píxeles mínimos |
| `tests/unit/whatsappWebhook.test.ts` | Firma de Meta válida e inválida, verificación `GET`, parseo de texto, imagen, documento, botón, eco y estado |
| `tests/unit/mercadopagoWhatsapp.test.ts` | `x-signature` (casos del archivo de la tienda), idempotencia |
| `tests/integration/whatsappTurno.test.ts` | Con Claude, Meta y la tienda simulados: mensajes duplicados no duplican respuesta; dos turnos en paralelo no se pisan; en `human` no contesta; topes; `confirmar_pedido` crea un solo pedido `whatsapp` con el cliente y los archivos; sin botón de pago no crea nada; con cotización vieja no crea nada; un pedido de 66 calcos con relleno no pasa a Mariano y uno de 100 pedidas sí |
| `tests/integration/planchasApi.test.ts` | Firma, tomar dos veces da `409`, el resultado crea el `print_file`, 3 errores crean la tarea |
| `tests/unit/permissions.contract` (existente) | Los permisos nuevos están completos |

### Armador (`python -m unittest`)
| Archivo | Qué verifica |
|---|---|
| `tests/test_corte.py` | Un diseño circular con corte silueta a 6 cm y separación de 2 mm: la línea queda a 2 mm ± 0,1 mm del borde del diseño y la calco cortada mide 60 mm ± 0,1 mm de lado mayor (P-5); piezas separadas quedan rodeadas por un solo contorno |
| `tests/test_acomodar.py` | Con los valores de P-5: 24 calcos cuadradas de 6 cm por hoja de 43×30 y 54 de 4 cm; 50 de 6 cm → 3 hojas; nada se sale del margen ni se superpone |
| `tests/test_pdf.py` | La página mide exactamente 430×300 mm (y 1.000×580); el trazo de corte usa una Separation con el nombre configurado |
| `tests/test_fondo.py` | Logo sobre blanco liso: el blanco de adentro de la letra "O" se conserva |

### Verificación manual
- [ ] Una plancha real impresa y cortada por la imprenta con el PDF del armador
- [ ] Una conversación completa desde un celular de prueba, en cada forma de pago
- [ ] Un pago real con Mercado Pago (monto mínimo) con la aplicación del CRM

---

## 10. Dependencias nuevas

**Tienda: ninguna.**

| Dónde | Librería | Qué resuelve | Por qué no alcanza código propio |
|---|---|---|---|
| CRM | `@anthropic-ai/sdk` | Llamadas a Claude con herramientas, salida estructurada, reintentos y tipos | Es el SDK oficial. A mano habría que reescribir reintentos, tipos y el manejo de errores |
| Mac | `rembg` + `onnxruntime` | Sacar fondos complejos (modelo `isnet-general-use`, ~180 MB) | Separar figura y fondo en una foto requiere un modelo entrenado |
| Mac | `opencv-python-headless`, `numpy` | Contornos, dilatación de la máscara y simplificación de la línea de corte | Reescribir detección de contornos no tiene sentido |
| Mac | `anthropic` | Revisión con Claude en modo manual (opcional) | SDK oficial |
| Mac | `pillow`, `reportlab` | Imágenes y PDF con tinta plana | Ya instalados |

WhatsApp y Mercado Pago se llaman con `fetch` desde el CRM (pocas rutas y bien
documentadas), sin SDK.

---

## 11. Preguntas abiertas del diseño

- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Cómo firma los webhooks el proveedor que
      se elija en P-1 y si manda los ecos de la app (`smb_message_echoes`). Se
      resuelve en la task 3.1, antes de escribir el webhook. **Si no manda ecos**,
      el bot no puede enterarse de que Mariano contestó desde el celular: RF-H4 se
      cumple con un botón "Tomar el chat" en la pantalla del CRM, y se le avisa a
      Mariano antes de seguir.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Cómo se declara una function de fondo en
      el runtime v2 que usa el CRM (todas sus functions pasan por `toV2()`). Si no
      se puede, el turno corre con Netlify Async Workloads o en la tarea programada
      cada minuto. Se resuelve en la task 3.2.
- [ ] `UNKNOWN / REQUIRES CONFIRMATION` — Formato de la imprenta (P-5).
