import type { Member, Thread } from './coordination';

function normalize(value: string) {
  return value.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
}
function matches(text: string, name: string) {
  return text.startsWith(name) && !/[\p{L}\p{N}_-]/u.test(text.charAt(name.length));
}
export function mentions(note: string, members: Member[] = []) {
  const names = members
    .map((member) => ({ member, key: normalize(member.name.trim()) }))
    .sort((a, b) => b.key.length - a.key.length);
  const recipients = new Set<Member>();
  const text = normalize(note);
  for (const at of text.matchAll(/(?:^|[\s(,;:])@/g)) {
    const tail = text.slice(at.index + at[0].length);
    const found = names.find(({ key }) => key && matches(tail, key));
    if (found && !found.member.suspended) recipients.add(found.member);
  }
  return [...recipients];
}
export function addressed(thread: Thread, members: Member[] | undefined, person: string) {
  for (const event of [...thread.events].reverse()) {
    if (event.author === person) return;
    if (mentions(event.note, members).some((m) => m.name === person)) return event;
  }
}
