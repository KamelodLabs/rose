'use client';
import { ViewMode } from '@/shared/lib/view-mode';
import { useState } from 'react';
import { useShelf, text, stamp, date } from './shelf';
type Member = { email: string; role: string; active: boolean; team: string; at: string };
type Group = {
  members: Member[];
  as: string;
  org: string;
  front: string;
  stage: string;
  owner: string;
};
const empty: Group = { members: [], as: '', org: '', front: '', stage: '', owner: '' };
export function useTeam(id: string) {
  const state = useShelf('team/' + id, empty);
  const current = state.data.members.find((m) => m.active && m.email === state.data.as);
  return {
    ...state,
    current,
    canEdit: current?.role !== 'Consulta',
    canApprove: !current || current.role === 'Supervisión',
  };
}
export function WriteScope({ id, children }: { id: string; children: React.ReactNode }) {
  const { canEdit } = useTeam(id);
  return (
    <fieldset disabled={!canEdit} className="grid min-w-0 gap-3">
      {!canEdit && <p className="text-sm text-muted">Modo de consulta · edición desactivada</p>}
      {children}
    </fieldset>
  );
}
export function ProgramScope({ id, children }: { id: string; children: React.ReactNode }) {
  const { canEdit } = useTeam(id);
  return <ViewMode.Provider value={!canEdit}>{children}</ViewMode.Provider>;
}
type Portfolio = {
  id: string;
  projects: { name: string; id: string; location: string | null }[];
  choose: (id: string) => Promise<void>;
};
export function Team({ id, projects, choose }: Portfolio) {
  const { data, write, feedback, current } = useTeam(id);
  const user = useShelf('profile', { name: '', units: 'Métrico' });
  function change(person: Member, patch: Partial<Member>) {
    write({ ...data, members: data.members.map((m) => (m === person ? { ...m, ...patch } : m)) });
  }
  return (
    <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
      <div className="space-y-4">
        <article>
          <h2>Portafolio · {projects.length}</h2>
          {projects.map((p) => (
            <button
              className="w-full text-left"
              key={p.id}
              disabled={p.id === id}
              onClick={() => choose(p.id)}
            >
              {p.name} · {p.location || 'Sin ubicación'}
            </button>
          ))}
        </article>
        <article>
          <h2>Espacio personal</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              user.write({ name: text(f, 'name'), units: text(f, 'units') });
            }}
          >
            <label>
              Nombre público
              <input
                key={user.data.name}
                required
                name="name"
                defaultValue={user.data.name}
                maxLength={80}
              />
            </label>
            <label>
              Sistema de unidades
              <select name="units" key={user.data.units} defaultValue={user.data.units}>
                <option>Métrico</option>
                <option>Imperial</option>
              </select>
            </label>
            <button>Guardar perfil</button>
            <p role="status">{user.feedback}</p>
          </form>
        </article>
        <article>
          <h2>{data.org || 'Organización'}</h2>
          <form
            key={JSON.stringify(data)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              write({
                ...data,
                org: text(f, 'org'),
                stage: text(f, 'stage'),
                front: text(f, 'front'),
                owner: text(f, 'owner'),
              });
            }}
          >
            {(
              [
                ['org', 'Organización'],
                ['stage', 'Etapa'],
                ['front', 'Frente de trabajo'],
                ['owner', 'Responsable'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input disabled={!!current} name={key} defaultValue={data[key]} maxLength={100} />
              </label>
            ))}
            {!current && <button>Guardar obra</button>}
          </form>
        </article>
      </div>
      <article>
        <h2>Equipo · {data.members.filter((m) => m.active).length}</h2>
        <p>Sesión local · {current ? current.email + ' / ' + current.role : 'Administración'}</p>
        <p>
          Consulta permite leer el trabajo sin publicar cambios. Campo puede registrar y comentar;
          Supervisión también aprueba y gestiona costos. El perfil personal y el selector de obras
          quedan disponibles. Simulación local, sin autenticación ni envío de correos.
        </p>
        {current ? (
          <button onClick={() => write({ ...data, as: '' })}>Volver a administración</button>
        ) : (
          <Invite data={data} write={write} />
        )}
        <p role="status">{feedback}</p>
        {data.members.map((m) => (
          <section key={m.email} className="space-y-2 border-t border-line py-3">
            <strong>{m.email}</strong>
            <p>
              {m.team} · {m.role} · {m.active ? 'Activo' : 'Invitación pendiente'} · {date(m.at)}
            </p>
            {!current && (
              <>
                <label>
                  Rol de {m.email}
                  <select value={m.role} onChange={(e) => change(m, { role: e.target.value })}>
                    <Roles />
                  </select>
                </label>
                {m.active ? (
                  <button onClick={() => write({ ...data, as: m.email })}>
                    Entrar como miembro
                  </button>
                ) : (
                  <button onClick={() => change(m, { active: true })}>Simular aceptación</button>
                )}
                <button
                  onClick={() =>
                    write({ ...data, members: data.members.filter((row) => row !== m) })
                  }
                >
                  {m.active ? 'Retirar del equipo' : 'Revocar invitación'}
                </button>
              </>
            )}
          </section>
        ))}
      </article>
    </div>
  );
}
function Roles() {
  return (
    <>
      <option>Consulta</option>
      <option>Campo</option>
      <option>Supervisión</option>
    </>
  );
}
function Invite({ data, write }: { data: Group; write: (value: Group) => boolean }) {
  const [error, warn] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const email = text(f, 'email').toLowerCase();
        if (data.members.some((m) => m.email === email)) {
          warn('Ya existe una invitación para este correo.');
          return;
        }
        const member = {
          email,
          team: text(f, 'team'),
          role: text(f, 'role'),
          active: false,
          at: stamp(),
        };
        if (write({ ...data, members: [member, ...data.members] })) {
          warn('');
          e.currentTarget.reset();
        }
      }}
    >
      <label>
        Correo
        <input type="email" required name="email" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Equipo
          <input name="team" maxLength={80} />
        </label>
        <label>
          Rol
          <select name="role">
            <Roles />
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button data-primary="">Preparar invitación</button>
    </form>
  );
}
