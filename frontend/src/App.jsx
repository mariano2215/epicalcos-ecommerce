import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import WelcomePopup from './components/WelcomePopup.jsx';
import WhatsAppButton from './components/WhatsAppButton.jsx';
import { CyberAvisoPreview } from './components/cyber/CyberBanner.jsx';
import Home from './routes/Home.jsx'; // Home eager (LCP)
import { isSectionHidden } from './config/site.js';
import { LANDING_SLUGS } from './config/landings.js';
import { FOTO_HERO } from './data/negociosFotos.js';
import { htmlInicial } from './lib/htmlInicial.js';
import TransicionRutas from './motion/TransicionRutas.jsx';

/**
 * `lazy` que además se puede pedir antes de mostrarla: la transición de página
 * (spec 050) espera el código de la ruta en vez de pasar por "Cargando…".
 */
const perezosa = (cargar) => Object.assign(lazy(cargar), { cargar });

// Resto lazy: bajan el initial bundle
const Categorias = perezosa(() => import('./routes/Categorias.jsx'));
const Category = perezosa(() => import('./routes/Category.jsx'));
const Producto = perezosa(() => import('./routes/Producto.jsx'));
const Personalizados = perezosa(() => import('./routes/Personalizados.jsx'));
const ArmaTuPack = perezosa(() => import('./routes/ArmaTuPack.jsx'));
const LandingUso = perezosa(() => import('./routes/LandingUso.jsx'));
const Mayorista = perezosa(() => import('./routes/Mayorista.jsx'));
const Epicyber = perezosa(() => import('./routes/Epicyber.jsx'));
// La foto del hero de /negocio es su LCP y se pedía recién con la página ya
// armada, peleando la red con los logos de marcas: se pide junto con el código.
const Negocio = perezosa(() => {
  try {
    const l = document.createElement('link');
    Object.assign(l, { rel: 'preload', as: 'image', href: FOTO_HERO.src });
    l.setAttribute('fetchpriority', 'high');
    document.head.append(l);
  } catch {
    /* solo adelanta la descarga */
  }
  return import('./routes/Negocio.jsx');
});
const Imprimibles = perezosa(() => import('./routes/Imprimibles.jsx'));
const Tatuajes = perezosa(() => import('./routes/Tatuajes.jsx'));
const Polaroid = perezosa(() => import('./routes/Polaroid.jsx'));
const Cart = perezosa(() => import('./routes/Cart.jsx'));
const Checkout = perezosa(() => import('./routes/Checkout.jsx'));
const PaymentSuccess = perezosa(() => import('./routes/PaymentSuccess.jsx'));
const PaymentTransfer = perezosa(() => import('./routes/PaymentTransfer.jsx'));
const PaymentPending = perezosa(() => import('./routes/PaymentPending.jsx'));
const PaymentError = perezosa(() => import('./routes/PaymentError.jsx'));
const Contact = perezosa(() => import('./routes/Contact.jsx'));
const Envios = perezosa(() => import('./routes/legal/Envios.jsx'));
const Cambios = perezosa(() => import('./routes/legal/Cambios.jsx'));
const Privacidad = perezosa(() => import('./routes/legal/Privacidad.jsx'));
const Terminos = perezosa(() => import('./routes/legal/Terminos.jsx'));

/**
 * Laboratorio de animaciones (spec 050): solo en desarrollo, o en un build hecho
 * a propósito con VITE_MOTION_LAB=1. En producción la condición es `false` al
 * compilar, así que ni la ruta ni su código llegan al bundle.
 */
const MotionLab =
  import.meta.env.DEV || import.meta.env.VITE_MOTION_LAB === '1' ? lazy(() => import('./motion/lab/MotionLab.jsx')) : null;

/** Qué componente pide cada ruta. Las que faltan no se precargan y listo. */
const POR_RUTA = [
  [/^\/categorias$/, Categorias],
  [/^\/categoria\//, Category],
  [/^\/producto\//, Producto],
  [/^\/personalizados$/, Personalizados],
  [/^\/armar-pack$/, ArmaTuPack],
  [/^\/negocio$/, Negocio],
  [/^\/mayorista$/, Mayorista],
  [/^\/tatuajes$/, Tatuajes],
  [/^\/polaroid$/, Polaroid],
  [/^\/carrito$/, Cart],
  [/^\/contacto$/, Contact],
  [new RegExp(`^/(${LANDING_SLUGS.join('|')})$`), LandingUso]
];
const precargar = (pathname) => POR_RUTA.find(([re]) => re.test(pathname))?.[1].cargar();

function RouteFallback() {
  const { pathname } = useLocation();
  const html = htmlInicial(pathname);
  // HTML propio, generado y escapado en el build (lib/fichaEstatica.js).
  if (html) return <div dangerouslySetInnerHTML={{ __html: html }} />;
  // Una pantalla entera: con 60vh el footer se veía mientras bajaba la ruta y
  // después saltaba (CLS 0,14 en /personalizados y /negocio).
  return (
    <div className="min-h-screen grid place-items-center text-white/40 text-sm">
      Cargando…
    </div>
  );
}

/**
 * Scrollea a la sección del hash (ej. /#faq). Reintenta unos frames por si el
 * destino todavía no montó al venir de otra página.
 */
function ScrollToHash() {
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = hash.slice(1);
    let tries = 0;
    const tryScroll = () => {
      const el = document.getElementById(id);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (tries++ < 12) setTimeout(tryScroll, 60);
    };
    tryScroll();
  }, [hash, pathname]);
  return null;
}

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToHash />
      <CyberAvisoPreview />
      <Header />
      <CartDrawer />
      <WelcomePopup />
      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          <TransicionRutas precargar={precargar}>
          {(ubicacion) => (
          <Routes location={ubicacion}>
            <Route path="/" element={<Home />} />
            <Route path="/categorias" element={<Categorias />} />
            <Route path="/categoria/:slug" element={<Category />} />
            <Route path="/producto/:slug/:ficha" element={<Producto />} />
            {/* Despublicada: la ruta redirige en vez de 404 para no perder los links
                viejos ni el tráfico de anuncios. Ver HIDDEN_SECTIONS en config/site.js. */}
            <Route
              path="/personalizados"
              element={isSectionHidden('personalizados') ? <Navigate to="/categorias" replace /> : <Personalizados />}
            />
            <Route
              path="/armar-pack"
              element={isSectionHidden('armar-pack') ? <Navigate to="/categorias" replace /> : <ArmaTuPack />}
            />
            {/* Landings por caso de uso para el tráfico de anuncios. Las URLs
                "bonitas" que apuntan a páginas que YA existen (/personalizados,
                /negocio, /mayorista) son 301 en netlify.toml, no rutas de acá:
                duplicar esas páginas sería contenido duplicado. */}
            {LANDING_SLUGS.map((s) => (
              <Route key={s} path={`/${s}`} element={<LandingUso slug={s} />} />
            ))}
            <Route path="/epicyber" element={<Epicyber />} />
            <Route path="/mayorista" element={<Mayorista />} />
            <Route path="/negocio" element={<Negocio />} />
            <Route
              path="/archivos-imprimibles"
              element={isSectionHidden('archivos-imprimibles') ? <Navigate to="/categorias" replace /> : <Imprimibles />}
            />
            <Route path="/tatuajes" element={<Tatuajes />} />
            <Route path="/polaroid" element={<Polaroid />} />
            <Route path="/carrito" element={<Cart />} />
            {MotionLab && <Route path="/motion-lab" element={<MotionLab />} />}
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/pago-exitoso" element={<PaymentSuccess />} />
            <Route path="/pago-transferencia" element={<PaymentTransfer />} />
            <Route path="/pago-pendiente" element={<PaymentPending />} />
            <Route path="/pago-error" element={<PaymentError />} />
            <Route path="/contacto" element={<Contact />} />
            <Route path="/politicas/envios" element={<Envios />} />
            <Route path="/politicas/cambios" element={<Cambios />} />
            <Route path="/politicas/privacidad" element={<Privacidad />} />
            <Route path="/terminos-y-condiciones" element={<Terminos />} />
            {/* Redirects de rutas viejas */}
            <Route path="/productos" element={<Navigate to="/categorias" replace />} />
            <Route path="/producto/:id" element={<Navigate to="/categorias" replace />} />
            <Route path="*" element={<Home />} />
          </Routes>
          )}
          </TransicionRutas>
        </Suspense>
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}
