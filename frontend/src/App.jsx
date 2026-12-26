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
import { htmlInicial } from './lib/htmlInicial.js';

// Resto lazy: bajan el initial bundle
const Categorias = lazy(() => import('./routes/Categorias.jsx'));
const Category = lazy(() => import('./routes/Category.jsx'));
const Producto = lazy(() => import('./routes/Producto.jsx'));
const Personalizados = lazy(() => import('./routes/Personalizados.jsx'));
const ArmaTuPack = lazy(() => import('./routes/ArmaTuPack.jsx'));
const LandingUso = lazy(() => import('./routes/LandingUso.jsx'));
const Mayorista = lazy(() => import('./routes/Mayorista.jsx'));
const Epicyber = lazy(() => import('./routes/Epicyber.jsx'));
const Negocio = lazy(() => import('./routes/Negocio.jsx'));
const Imprimibles = lazy(() => import('./routes/Imprimibles.jsx'));
const Tatuajes = lazy(() => import('./routes/Tatuajes.jsx'));
const Polaroid = lazy(() => import('./routes/Polaroid.jsx'));
const Cart = lazy(() => import('./routes/Cart.jsx'));
const Checkout = lazy(() => import('./routes/Checkout.jsx'));
const PaymentSuccess = lazy(() => import('./routes/PaymentSuccess.jsx'));
const PaymentTransfer = lazy(() => import('./routes/PaymentTransfer.jsx'));
const PaymentPending = lazy(() => import('./routes/PaymentPending.jsx'));
const PaymentError = lazy(() => import('./routes/PaymentError.jsx'));
const Contact = lazy(() => import('./routes/Contact.jsx'));
const Envios = lazy(() => import('./routes/legal/Envios.jsx'));
const Cambios = lazy(() => import('./routes/legal/Cambios.jsx'));
const Privacidad = lazy(() => import('./routes/legal/Privacidad.jsx'));
const Terminos = lazy(() => import('./routes/legal/Terminos.jsx'));

function RouteFallback() {
  const { pathname } = useLocation();
  const html = htmlInicial(pathname);
  // HTML propio, generado y escapado en el build (lib/fichaEstatica.js).
  if (html) return <div dangerouslySetInnerHTML={{ __html: html }} />;
  return (
    <div className="min-h-[60vh] grid place-items-center text-white/40 text-sm">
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
          <Routes>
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
        </Suspense>
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
}
