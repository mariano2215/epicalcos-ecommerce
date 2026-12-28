import { useEffect, useState } from 'react';
import { dibujarVistaCalco, hayTransparencia } from '../lib/vistaCalco.js';

/** ¿Tiene fondo transparente? Mira una copia chica, sin letterbox. */
function transparente(img) {
  try {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, 64, 64);
    return hayTransparencia(ctx.getImageData(0, 0, 64, 64).data);
  } catch {
    return null;
  }
}

/**
 * La calco ya cortada (borde blanco incluido) como imagen, para poder usarla
 * también de MÁSCARA: el brillo tornasolado sigue la silueta y no un cuadrado.
 *
 * Trabaja sobre una copia en el navegador. El archivo del cliente no se toca, no
 * se vuelve a subir y no se guarda: la URL se libera al desmontar.
 *
 * `lista` = la imagen ya es una calco terminada (el logo de muestra, un recorte
 * del catálogo) y no necesita borde.
 */
export function useCalcoDibujada({ url, corte = 'silueta', transparencia, lista = false }) {
  const [r, setR] = useState({ src: lista ? url : null, falla: false });
  useEffect(() => {
    if (!url || lista) return void setR({ src: url || null, falla: false });
    let vivo = true;
    let propia = null;
    const img = new Image();
    img.onload = () => {
      const lienzo = document.createElement('canvas');
      const ok = dibujarVistaCalco(lienzo, img, {
        corte, transparencia: transparencia ?? transparente(img), lado: 420, conSombra: false
      });
      if (!ok) return void (vivo && setR({ src: null, falla: true }));
      try {
        lienzo.toBlob((b) => {
          if (!vivo || !b) return;
          propia = URL.createObjectURL(b);
          setR({ src: propia, falla: false });
        });
      } catch {
        if (vivo) setR({ src: null, falla: true });
      }
    };
    img.onerror = () => vivo && setR({ src: null, falla: true });
    if (/^https?:/.test(url) && !url.startsWith(location.origin)) img.crossOrigin = 'anonymous';
    img.src = url;
    return () => {
      vivo = false;
      if (propia) URL.revokeObjectURL(propia);
    };
  }, [url, corte, transparencia, lista]);
  return r;
}
