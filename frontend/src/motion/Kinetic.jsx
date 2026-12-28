import './escenas.css';

/**
 * Kinetic Typography (efecto 09): una parte fija y una palabra que cambia.
 *
 * El texto completo va aparte, una sola vez y sin moverse, para lectores de
 * pantalla y buscadores; lo que se anima es `aria-hidden`. `indice` lo maneja
 * quien la usa, así la palabra y el objeto cambian juntos.
 */
export default function Kinetic({ fijo, palabras, indice, frase, as: Tag = 'h2', className = '', id }) {
  const n = palabras.length;
  const anterior = (indice - 1 + n) % n;
  return (
    <Tag id={id} className={className}>
      <span className="sr-only">{frase}</span>
      <span aria-hidden="true">
        <span className="block">{fijo}</span>
        <span className="kinetic">
          <span className="kinetic__pila">
            {palabras.map((p, i) => (
              <span key={p} className="kinetic__palabra gradient-text" data-estado={i === indice ? 'entra' : i === anterior ? 'sale' : undefined}>
                {p}
              </span>
            ))}
          </span>
        </span>
      </span>
    </Tag>
  );
}
