import type { SharedProject, Turn, Activity } from '@/shared/continuity/project';
import { zones, zoneName } from '@/shared/continuity/zones';
const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function day(text: string, base: string) {
  const iso = text.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const local = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (local) return [local[3], local[2]!.padStart(2, '0'), local[1]!.padStart(2, '0')].join('-');
  const weekday = weekdays.findIndex((w) => text.includes(w));
  const d = new Date(base);
  const relative = text.includes('pasado mañana') ? 2 : text.includes('mañana') ? 1 : 0;
  const offset = weekday === -1 ? relative : (weekday - d.getUTCDay() + 7) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function clock(text: string) {
  const match = text.match(/(?:a las? |\b(?=\d{1,2}:))(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!match) return '';
  const hours = Number(match[1]);
  const suffix = match[3];
  if (suffix && (hours < 1 || hours > 12)) return '??:??';
  const h = suffix ? (hours % 12) + (suffix === 'pm' ? 12 : 0) : hours;
  return String(h).padStart(2, '0') + ':' + (match[2] ?? '00');
}
function reminder(prompt: string, base: string) {
  const text = prompt.toLowerCase().replace('miercoles', 'miércoles').replace('sabado', 'sábado');
  const daily = /diari[oa]|cada día|todos los días/.test(text);
  const weekly =
    /semanal|cada semana/.test(text) || weekdays.some((w) => text.includes('cada ' + w));
  return { date: day(text, base), time: clock(text), interval: daily ? 1 : weekly ? 7 : 0 };
}

const command =
  /^(?:por favor[, ]+)?(?:recu[ée]rdame|av[ií]same|recordar|recordatorio|(?:crea|crear|programa|programar|pon|poner) (?:un )?recordatorio(?: para)?)[ :]+/i;

export function reminderTitle(prompt: string) {
  const raw = prompt.trim().replace(command, '').trim();
  const clean = raw
    .replace(
      /\b(?:cada |el )?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b|\b(?:pasado mañana|mañana|hoy|cada semana|todos los días|cada día)\b/gi,
      ' ',
    )
    .replace(/\ba las? \d{1,2}(?::\d\d)?(?:\s*(?:am|pm)\b)?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean ? clean[0]!.toUpperCase() + clean.slice(1) : raw;
}
export function reminderProposal(
  p: SharedProject,
  prompt: string,
  task?: Activity,
): Turn | undefined {
  if (
    !command.test(prompt.trim()) ||
    /^recordatorios? (de |pendiente|para hoy)/i.test(prompt.trim())
  )
    return;
  const start = new Date();
  const timeZone = zones.find((z) => prompt.toLowerCase().includes(zoneName(z)!.toLowerCase()));
  const base = start.toLocaleDateString('sv-SE', { timeZone });
  const alarm = reminder(prompt, base);
  const body = reminderTitle(prompt);
  return {
    prompt,
    created: start.toISOString(),
    body,
    kind: 'aviso',
    status: 'review',
    taskId: task?.id ?? p.tasks[0]!.id,
    scope: task ? 'task' : 'project',
    original: '',
    alarm: { ...alarm, timeZone },
  };
}
