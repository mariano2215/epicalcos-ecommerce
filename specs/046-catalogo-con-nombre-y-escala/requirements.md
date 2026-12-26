# Requirements — Escala, categorías flacas y colecciones

| | |
|---|---|
| **Spec** | `046-catalogo-con-nombre-y-escala` |
| **Estado** | `READY FOR REVIEW` — ⛔ **no autoriza la implementación** |
| **Fecha** | 20/11/2026 |
| **Autor** | Claude, a partir del Plan de conversión del 20/11/2026 |

> **Este documento define QUÉ debe suceder, no CÓMO.**

> **Recortada el 26/12/2026.** Los nombres de los diseños y el buscador por nombre
> pasaron a la [`048`](../048-nombres-buscables/requirements.md) (decisión de
> Mariano, P-7). Acá quedan la foto de escala, las categorías flacas y las
> colecciones. La carpeta conserva su nombre: las specs no se renumeran.

---

## 1. Problema

- **Sin escala**: la ficha tiene una sola imagen sobre blanco; no se entiende
  cuánto mide una calco de 4, 6 o 9 cm puesta en un termo o un celular.
- **Categorías flacas**: Hockey (1), Animales (2), Racing (2), Rosa (5), Gamer
  (6), Clubes de Rosario (8), contra Boca (125). Una hinchada grande con 2
  diseños se lee como que no hay.
- **Pensadas por tema, no por uso**: las landings de termo y notebook existen,
  pero no hay colecciones de celular, casco, regalo ni temporada.

## 2. Objetivo

Que toda ficha muestre la escala real y que el catálogo se pueda recorrer por uso y por temporada.

**Cómo se sabrá que funcionó**: `select_item` por sesión y
`add_to_cart` desde fichas y colecciones.

## 3. Scope
- [ ] Segunda imagen en toda ficha: foto real de escala por tamaño (4, 6 y 9 cm
      sobre un termo y un celular), una por tamaño, reutilizada.
- [ ] Categorías con menos de 12 diseños: completarlas o esconderlas del listado.
- [ ] Colecciones por uso (termo, notebook, celular, casco) y de temporada
      (Verano, Viajes, Van Life, Vuelta a clases), con diseños que ya existen.

## 4. Fuera de scope
- Nombres de diseños, buscador y URLs de las fichas: spec 048.
- Diseños nuevos (salvo para completar categorías flacas, P-3).

## 7. Requisitos funcionales
- **RF-3** La foto de escala es una foto real (nada de renders presentados como
  foto) y dice el tamaño.
- **RF-4** Una categoría escondida sigue accesible por su URL.

## 9. Reglas de negocio
- Ninguna propia. Cómo se nombran los diseños lo define la 048.

## 11. Analytics necesarios
- Ninguno nuevo: `select_item` y `add_to_cart` ya existen. Los del buscador son de
  la 048.

## 12. Preguntas abiertas
- [ ] **P-2** ¿Podés sacar las 6 fotos de escala (3 tamaños × termo y celular)?
- [ ] **P-3** Categorías flacas: ¿completar (Racing, Independiente, San Lorenzo…)
      o esconder?
