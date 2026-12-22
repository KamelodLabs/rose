type Notice = {
  created: string;
  date: string;
  body: string;
  interval: number;
  suspended?: boolean;
};
type Person = { name: string; role: string; suspended?: boolean };
export function agreementKey(item: Notice) {
  const token = Array.from(item.created, (c) => c.codePointAt(0)!.toString(16)).join('-');
  return 'agenda-' + token + (item.interval ? '-' + item.date : '');
}
export function assignees(members: Person[] = []) {
  return members.filter((m) => !m.suspended && ['field', 'reviewer'].includes(m.role));
}
export function agreement(item: Notice, taskId: string, owner: string, members: Person[]) {
  if (item.suspended || !item.date || !taskId || !assignees(members).some((m) => m.name === owner))
    return;
  return {
    id: agreementKey(item),
    taskId,
    owner,
    due: item.date,
    kind: 'Acuerdo' as const,
    events: [
      {
        date: new Date().toISOString(),
        action: 'Abrir' as const,
        author: 'Gestión',
        note: item.body,
      },
    ],
  };
}
export function postponeDay(day: string, today: string, interval = 0) {
  const weekly = interval === 7;
  const base = !weekly && day < today ? today : day;
  const newDay = new Date(Date.parse(base + 'T12:00:00Z') + (weekly ? 7 : 1) * 86400000)
    .toISOString()
    .slice(0, 10);
  return newDay.startsWith('+') ? day : newDay;
}

export function agreementStatus(action: string) {
  if (action === 'Verificar cumplimiento') return 'Verificado';
  return action === 'Cumplir' ? 'Por verificar' : 'Pendiente';
}
