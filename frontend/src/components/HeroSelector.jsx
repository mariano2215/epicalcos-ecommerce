import { Link } from 'react-router-dom';
import { HERO_SELECTOR, TARJETAS_HERO } from '../config/selectorCompra.js';
import CapasHero from '../motion/CapasHero.jsx';
import { trackSelectorCompra, trackWholesaleClick, trackPackElegido } from '../lib/analytics.js';

/**
 * El hero del Home desde la spec 047 (14/12/2026): H1, subtítulo y DOS caminos
 * —armar un pack mixto o pedir calcos con tu logo—, como tarjetas-link.
 *
 * Reemplaza al selector POR MENOR / POR MAYOR de la spec 031 (enmienda E-1):
 * con el mínimo de 10 calcos ya no hay compra "por menor", y un paso menos
 * hasta el armador. El nombre del archivo se mantiene para no tocar el Home ni
 * el prerender; `trackSelectorCompra` sigue saliendo con `paso: 'destino'`
 * para no cortar la serie que ya se lee en GA4.
 *
 * Es texto y links: el LCP es el H1, que no espera ninguna imagen ni ningún
 * chunk. El fondo es `.hero-gradient`, el mismo degradado de siempre.
 *
 * A 375 px las dos tarjetas van en columna, con la del pack mixto primero:
 * es el camino de la mayoría del tráfico (anuncios de Instagram, celular).
 */
function trackTarjeta(t) {
  trackSelectorCompra({ paso: 'destino', opcion: t.id });
  trackPackElegido({ id: `hero_${t.id}`, nombre: t.titulo, origen: 'hero' });
  if (t.id === 'negocio') trackWholesaleClick('hero_negocio');
}

export default function HeroSelector() {
  const [inicioH1, resaltadoH1] = HERO_SELECTOR.h1;

  return (
    <section className="hero-gradient relative">
      <CapasHero />
      <div className="container-app relative pt-10 pb-12 sm:pt-14 md:pt-20 md:pb-20 text-center">
        <h1 className="font-display font-black text-[2rem] sm:text-5xl lg:text-6xl leading-[1.05] tracking-tight text-balance max-w-4xl mx-auto">
          {inicioH1} <span className="gradient-text">{resaltadoH1}</span>
        </h1>
        <p className="mt-4 text-white/80 text-base md:text-lg max-w-2xl mx-auto text-balance">
          {HERO_SELECTOR.subtitulo}
        </p>

        <ul className="mt-7 grid gap-3 sm:grid-cols-2 max-w-3xl mx-auto text-left">
          {TARJETAS_HERO.map((t) => (
            <li key={t.id}>
              <Link
                to={t.to}
                onClick={() => trackTarjeta(t)}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 sm:p-5 min-h-[96px] h-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  t.destacada ? 'border-transparent text-white' : 'border-white/25 bg-black/35 hover:border-white/60'
                }`}
                style={t.destacada ? { background: 'linear-gradient(135deg,#FF1B8D,#FF5A1F)' } : undefined}
              >
                <span className="min-w-0">
                  <span className="block font-display font-black text-xl sm:text-2xl uppercase leading-tight">
                    {t.titulo}
                  </span>
                  <span className={`block text-sm font-semibold mt-0.5 ${t.destacada ? 'text-white' : 'text-brand-yellow'}`}>
                    ({t.etiqueta})
                  </span>
                  <span className={`block text-sm mt-1.5 leading-snug ${t.destacada ? 'text-white/90' : 'text-white/65'}`}>
                    {t.texto[0]}
                    <br />
                    {t.texto[1]}
                  </span>
                </span>
                <span aria-hidden className="text-2xl shrink-0">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
