// La lista de diseños (public/lista-disenos.html) no pasa por el bundle y arma las
// direcciones con su propia copia de slugDiseno. Si las dos reglas se separan, la
// página queda llena de fotos rotas sin que nada más avise.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PUBLIC = resolve(__dirname, '../../public');
const html = readFileSync(resolve(PUBLIC, 'lista-disenos.html'), 'utf8');

describe('lista de diseños', () => {
  it('cada foto que arma existe', () => {
    const fuente = html.match(/\/\* slug:inicio \*\/([\s\S]*?)\/\* slug:fin \*\//)[1];
    const plano = (s) => String(s).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const slug = new Function('plano', `${fuente}; return slug;`)(plano);
    const { c } = JSON.parse(readFileSync(resolve(PUBLIC, 'data/buscador.json'), 'utf8'));
    const rotas = [];
    let total = 0;
    for (const [cat, items] of Object.entries(c)) {
      for (const [num, nombre] of items) {
        total++;
        const s = slug(nombre);
        if (!existsSync(resolve(PUBLIC, 'stickers', cat, `${s ? `${s}-` : ''}${num}.webp`))) rotas.push(`${cat}/${num}`);
      }
    }
    expect(total).toBeGreaterThan(6000);
    expect(rotas).toEqual([]);
  });

  it('no se ofrece a Google', () => {
    expect(html).toContain('<meta name="robots" content="noindex">');
  });
});
