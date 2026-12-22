const names: Record<string, string> = {
  'America/Mexico_City': 'Ciudad de México',
  'America/Cancun': 'Cancún',
  'America/Tijuana': 'Tijuana',
  'America/Hermosillo': 'Hermosillo',
  'America/Mazatlan': 'Mazatlán',
  'America/Monterrey': 'Monterrey',
  'America/Chihuahua': 'Chihuahua',
  'America/Bogota': 'Bogotá',
  'America/Lima': 'Lima',
  'America/Santiago': 'Santiago',
  'America/Argentina/Buenos_Aires': 'Buenos Aires',
  'America/Los_Angeles': 'Los Ángeles',
  'America/New_York': 'Nueva York',
  'Europe/Madrid': 'Madrid',
  UTC: 'UTC',
};
export const zones = Object.keys(names);
export function zoneName(zone?: string) {
  return zone ? names[zone] : 'Hora de cada dispositivo';
}
const clocks = new Map<string, Intl.DateTimeFormat>();
export function zoneDay(zone: string | undefined, fallback: string, now = new Date()) {
  if (!zone) return fallback;
  const clock =
    clocks.get(zone) ??
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  clocks.set(zone, clock);
  const parts = clock.formatToParts(now);
  return ['year', 'month', 'day'].map((k) => parts.find((p) => p.type === k)!.value).join('-');
}
