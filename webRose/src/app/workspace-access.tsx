'use client';
import { useState, useSyncExternalStore } from 'react';
import { AgentOrb } from '@/shared/ui/agent-orb';
import { Button } from '@/shared/ui/button';
import type { SharedProject } from '@/shared/continuity/project';
import type { Member } from '@/shared/continuity/coordination';
type Projects = { project: SharedProject }[];
type Guest = { project: string; id: string };
const key = 'duspine.local.session';
const changed = 'duspine-access';
function listen(fn: () => void) {
  window.addEventListener('storage', fn);
  window.addEventListener(changed, fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener(changed, fn);
  };
}
function read() {
  try {
    return localStorage.getItem(key) ?? 'personal';
  } catch {
    return 'personal';
  }
}
function readGuest(raw: string): Guest | undefined {
  try {
    const value = JSON.parse(raw);
    if (typeof value?.id === 'string' && typeof value.project === 'string') return value;
  } catch {
    return;
  }
}
function memberKey(m: Member) {
  return m.id ?? 'legacy:' + m.name;
}
export function useAccess(projects: Projects) {
  const raw = useSyncExternalStore(listen, read, () => 'personal');
  const guest = readGuest(raw);
  const target = projects.find((p) => p.project.id === guest?.project);
  const member = target?.project.members?.find((m) => !m.suspended && memberKey(m) === guest?.id);
  const [failure, fail] = useState(false);
  function set(value: string) {
    try {
      localStorage.setItem(key, value);
      fail(false);
      window.dispatchEvent(new Event(changed));
    } catch {
      fail(true);
    }
  }
  return {
    member,
    guest,
    failure,
    closed: raw !== 'personal' && !member,
    signOut: () => set('closed'),
    enter: (invite?: Guest) => set(invite ? JSON.stringify(invite) : 'personal'),
  };
}
type Access = ReturnType<typeof useAccess>;
export function EntryScreen({ projects, access }: { projects: Projects; access: Access }) {
  const [mode, choose] = useState('Inicio');
  const [query, search] = useState('');
  const invites = projects
    .flatMap(({ project: p }) =>
      (p.members ?? []).filter((m) => !m.suspended).map((m) => ({ p, m })),
    )
    .filter(({ p, m }) =>
      [p.name, p.site?.organization, m.name, m.company]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-6 py-12">
      <AgentOrb size={92} label="Dosp" />
      <h1 className="text-3xl font-semibold">{mode === 'Inicio' ? 'Entrar a Duspine' : mode}</h1>
      <p className="text-sm text-muted">
        Perfiles locales de este navegador. Los cambios se guardan en la obra elegida.
      </p>
      {access.failure && (
        <p role="alert">No se pudo guardar la sesión. Revisa el almacenamiento del navegador.</p>
      )}
      {access.guest && (
        <p role="status">
          La invitación anterior ya no está disponible. Revisa la obra y el perfil.
        </p>
      )}
      {mode === 'Inicio' ? (
        <>
          <Button onClick={() => access.enter()}>Continuar con mi perfil personal</Button>
          <Button variant="secondary" onClick={() => choose('Invitaciones')}>
            Entrar por invitación
          </Button>
          <Button variant="ghost" onClick={() => choose('Recuperar acceso')}>
            Recuperar acceso
          </Button>
        </>
      ) : (
        <>
          {mode === 'Invitaciones' ? (
            <>
              <input
                type="search"
                className="rounded-control border border-line bg-canvas p-3"
                aria-label="Buscar invitación"
                placeholder="Obra, organización o nombre"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <div className="grid max-h-[42dvh] overflow-auto">
                {invites.map(({ p, m }) => (
                  <button
                    className="grid gap-1 border-b border-line py-4 text-left hover:bg-raised"
                    key={JSON.stringify([p.id, memberKey(m)])}
                    onClick={() => access.enter({ project: p.id, id: memberKey(m) })}
                  >
                    <strong>
                      {m.name} · {p.name}
                    </strong>
                    <span className="text-sm text-muted">
                      {[
                        p.site?.organization,
                        m.company,
                        m.role === 'field'
                          ? 'Ejecución'
                          : m.role === 'reviewer'
                            ? 'Revisión'
                            : 'Lectura',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </button>
                ))}
                {!invites.length && (
                  <p>
                    No hay invitaciones que coincidan. El perfil personal puede añadir integrantes
                    en Equipo.
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <p>
                Recupera el perfil personal de este navegador. Se conservarán tus obras y
                borradores. Si trabajas como invitado, selecciona de nuevo tu obra y tu nombre.
              </p>
              <Button onClick={() => access.enter()}>Recuperar perfil personal</Button>
              <Button variant="secondary" onClick={() => choose('Invitaciones')}>
                Buscar mi invitación
              </Button>
            </>
          )}
          <Button variant="ghost" onClick={() => choose('Inicio')}>
            Volver
          </Button>
        </>
      )}
    </main>
  );
}
export function GuestBar({ access, name }: { access: Access; name: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="max-w-40 truncate">
        {name} · {access.member?.name}
      </span>
      <Button size="sm" variant="ghost" onClick={access.signOut}>
        Salir
      </Button>
      {access.failure && <span role="alert">No se pudo cerrar la sesión.</span>}
    </div>
  );
}
