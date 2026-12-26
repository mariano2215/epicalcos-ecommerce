# Design — Escala, categorías flacas y colecciones

> Nombres y buscador pasaron a la 048 el 26/12/2026 (eran D-1 y D-2).

## 0. Hallazgos del discovery
- Catálogo en JSON estáticos `public/data/<categoria>.json` + `catalog.json`
  (docs/database.md §2), regenerados por `import-catalogo-completo.mjs`.
- SKUs estables y append-only en `skus.json` (feed de Meta): **no renumerar**.
- `config/landings.js` + `routes/LandingUso.jsx` ya arman `/calcos-termo` y
  `/calcos-notebook`.

## 1. Arquitectura propuesta

| Decisión | Alternativas | Por qué |
|---|---|---|
| **D-3** Colecciones como entradas nuevas en `config/landings.js` | rutas nuevas | ya existe la plantilla |
| **D-4** Fotos de escala en `public/images/escala/{tamano}-{objeto}.webp` | Cloudinary | son 6 archivos fijos |

## 2. Componentes afectados
- `routes/Producto.jsx` (foto de escala), `routes/Categorias.jsx` (umbral de 12),
  `config/landings.js` (colecciones).

## 3. Datos
Nada nuevo en `localStorage` ni en Blobs.

## 9. Testing
Umbral de categorías flacas y colecciones nuevas; el feed de Meta mantiene los
SKUs.

## 10. Dependencias nuevas
Ninguna.
