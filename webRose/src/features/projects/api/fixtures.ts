import type { PortfolioProject } from '../model/project';

/**
 * Demo portfolio for /resumen, never the obras of the switcher. Values are intentionally non-round
 * so the shell reads like an operating product.
 */
export const projectsFixture: PortfolioProject[] = [
  {
    id: 'torre-alba-norte',
    name: 'Torre Alba Norte',
    location: 'Monterrey, N.L.',
    phase: 'Estructura',
    physical: 63.7,
    financial: 60.2,
    deviation: -3.5,
    status: 'En riesgo',
    updated: 'Hoy, 09:42',
  },
  {
    id: 'parque-logistico-xalapa',
    name: 'Parque Logístico Xalapa',
    location: 'Xalapa, Ver.',
    phase: 'Acabados',
    physical: 81.6,
    financial: 84.1,
    deviation: 2.5,
    status: 'En obra',
    updated: 'Hoy, 08:18',
  },
  {
    id: 'hospital-san-jeronimo',
    name: 'Hospital San Jerónimo',
    location: 'Puebla, Pue.',
    phase: 'Instalaciones',
    physical: 47.9,
    financial: 45.3,
    deviation: -2.6,
    status: 'En obra',
    updated: 'Ayer, 18:05',
  },
  {
    id: 'ptar-atotonilco',
    name: 'Ampliación PTAR Atotonilco',
    location: 'Atotonilco, Hgo.',
    phase: 'Cimentación',
    physical: 22.8,
    financial: 25.4,
    deviation: 2.6,
    status: 'En pausa',
    updated: '24 nov, 16:31',
  },
];
