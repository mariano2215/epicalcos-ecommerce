import { CALCOS_DEMO, LOGO_MUESTRA } from './calcos.js';
import { SIMULADOR } from '../config/personalizadosLanding.js';
import Simulador from './Simulador.jsx';

/** /personalizados: para probar el simulador antes de tener un archivo a mano. */
export function SimuladorPersonalizados() {
  return (
    <section className="seccion" aria-labelledby="titulo-simulador">
      <div className="container-app max-w-xl">
        <h2 id="titulo-simulador" className="font-display font-extrabold text-3xl md:text-4xl leading-[1.05] text-center">{SIMULADOR.titulo}</h2>
        <p className="text-white/65 mt-3 mb-6 text-center">{SIMULADOR.bajada}</p>
        <Simulador url={CALCOS_DEMO[0]} lista origen="personalizados_muestra" />
      </div>
    </section>
  );
}

/** /negocio: con el logo recién subido o, si todavía no hay, uno de muestra. */
export function SimuladorNegocio({ logo }) {
  return (
    <section className="seccion" aria-labelledby="titulo-simulador">
      <div className="container-app max-w-xl">
        <h2 id="titulo-simulador" className="font-display font-extrabold text-3xl md:text-4xl leading-[1.05] text-center">Mirá tu logo en tu packaging</h2>
        <p className="text-white/65 mt-3 mb-6 text-center">
          {logo ? 'Este es el logo que subiste. Probalo en lo que usás todos los días.' : 'Subí tu logo en el formulario y aparece acá. Mientras, probá con este.'}
        </p>
        <Simulador key={logo || 'muestra'} url={logo || LOGO_MUESTRA} lista={!logo} origen={logo ? 'negocio_logo' : 'negocio_muestra'}
          superficies={['bolsa', 'caja', 'vaso', 'packaging', 'botella', 'termo', 'notebook', 'celular']} />
      </div>
    </section>
  );
}
