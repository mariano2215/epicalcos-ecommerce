import { CALCOS_DEMO, LOGO_MUESTRA } from './calcos.js';
import { trackHeroCta } from '../lib/analytics.js';
import Vitrina from './Vitrina.jsx';
import BotonMagnetico from './BotonMagnetico.jsx';

/** Consumidores: del termo a la valija, con la misma calco. */
export const ESCENAS_CONSUMO = [
  { objeto: 'termo', palabra: 'termo.' },
  { objeto: 'notebook', palabra: 'notebook.' },
  { objeto: 'celular', palabra: 'celular.' },
  { objeto: 'botella', palabra: 'botella.' },
  { objeto: 'valija', palabra: 'mundo.' }
];
/** Negocios: de la bolsa lisa al pedido terminado. */
export const ESCENAS_NEGOCIO = [
  { objeto: 'bolsa', palabra: 'cada bolsa.' },
  { objeto: 'caja', palabra: 'cada caja.' },
  { objeto: 'vaso', palabra: 'cada detalle.' },
  { objeto: 'packaging', palabra: 'cada entrega.' },
  { objeto: 'pedido', palabra: 'cada pedido.' }
];

export function VitrinaConsumo({ pagina = 'home', arranque = 0, control }) {
  return (
    <section className="seccion overflow-x-clip" aria-labelledby="titulo-vitrina">
      <div className="container-app">
        <Vitrina
          id="titulo-vitrina"
          fijo="Personalizá tu"
          frase="Personalizá tu termo, tu notebook, tu celular, tu botella, tu mundo."
          bajada="Una misma calco, donde quieras. Subí tu diseño y mirala puesta antes de pedirla."
          escenas={ESCENAS_CONSUMO}
          arranque={arranque}
          calco={CALCOS_DEMO[0]}
          calcos={CALCOS_DEMO}
          control={control}
          cta={
            <BotonMagnetico to="/personalizados" onClick={() => trackHeroCta({ pagina, cta: 'vitrina' })} className="btn-primary min-h-[48px]">
              Personalizá ahora
            </BotonMagnetico>
          }
        />
      </div>
    </section>
  );
}

export function VitrinaNegocio({ logo = LOGO_MUESTRA, control }) {
  return (
    <section className="seccion overflow-x-clip" aria-labelledby="titulo-vitrina-negocio">
      <div className="container-app">
        <Vitrina
          id="titulo-vitrina-negocio"
          fijo="Tu marca en"
          frase="Tu marca en cada pedido, cada bolsa, cada caja, cada entrega, cada detalle."
          bajada="El packaging de siempre, con tu logo pegado. Sin mandar a imprimir cajas ni bolsas."
          escenas={ESCENAS_NEGOCIO}
          calco={logo}
          control={control}
          comparar={{ sin: 'Ver sin tu marca', con: 'Ver con tu marca' }}
          cta={
            <BotonMagnetico to="/negocio#cotizar" onClick={() => trackHeroCta({ pagina: 'negocio', cta: 'vitrina' })} className="btn-primary min-h-[48px]">
              Cotizar mis calcos
            </BotonMagnetico>
          }
        />
      </div>
    </section>
  );
}
