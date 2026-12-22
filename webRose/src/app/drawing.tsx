import { useId } from 'react';

function Slab({ index }: { index: number }) {
  return (
    <g transform={'translate(0 ' + -index * 27 + ')'} strokeLinejoin="round">
      <path d="M70 238 198 180 351 241 223 300Z" fill="#2b3036" />
      <path d="M70 238v5l153 62v-5z" fill="#686e74" />
      <path d="M223 300v5l128-59v-5Z" fill="#444b52" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path
            d={`M${70 + i * 38} ${238 + i * 15.5}l128-58 M${70 + i * 32} ${238 - i * 14.5}l153 61`}
            opacity=".36"
            strokeWidth=".65"
          />
          {index < 5 ? (
            <path
              d={`M${76 + i * 36} ${237 + i * 14.6}v-24h4v25Z M${225 + i * 30} ${295 - i * 13.9}v-24h3v23Z`}
              fill="#1c1c1e"
            />
          ) : null}
        </g>
      ))}
    </g>
  );
}
export function Drawing() {
  const id = useId();
  return (
    <svg
      viewBox="0 0 430 350"
      role="img"
      aria-label="Estructura de seis niveles en proyección axonométrica"
      className="drawing"
    >
      <defs>
        <pattern id={id} width="50" height="22" patternUnits="userSpaceOnUse">
          <path d="M0 0 50 22M50 0 0 22" fill="none" stroke="#95999b" strokeWidth=".5" />
        </pattern>
      </defs>
      <rect width="430" height="350" fill={'url(#' + id + ')'} opacity=".26" />
      <g stroke="#b1c0c9" fill="none" strokeWidth=".8" strokeDasharray="4 4">
        <path d="M70 270V63M198 190V16M351 270V60M223 327V126M20 125 252 20M175 22 400 111M22 258 220 168M179 173 401 259" />
      </g>
      <g stroke="#eaf1f6" strokeWidth="1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Slab key={i} index={i} />
        ))}
        <path d="M125 96 202 62 292 98 216 132Z" fill="#9cc6e0" fillOpacity=".38" />
        <path d="M173 95V68l30-13 28 11v27l-30 14Z" fill="#39444b" />
        <path d="M173 68 201 80 231 66M201 80v27" fill="none" />
      </g>
      <g stroke="#b7b7bc" strokeWidth=".8" fill="none">
        <path d="M45 105v143m-5-138h12m-12 133h12m200 75 133-61m-6-2 9 7m-137 52 8 8M292 98l42-58h60" />
        <circle cx="292" cy="98" r="3" fill="#9cc6e0" />
      </g>
      <g fontSize="10" fontFamily="monospace" fill="#dfe3e7">
        <text x="346" y="34">
          A — 01
        </text>
        <text x="307" y="308">
          1 : 200
        </text>
      </g>
    </svg>
  );
}
