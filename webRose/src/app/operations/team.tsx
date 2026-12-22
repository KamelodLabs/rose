'use client';
import { Crew, Initials, PersonPicker } from '@/shared/ui/person-picker';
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
  const { canEdit, data } = useTeam(id);
  return (
    <Crew.Provider value={crew(data)}>
      <fieldset disabled={!canEdit} className="grid min-w-0 gap-3">
        {!canEdit && <p className="text-sm text-muted">Modo de consulta · edición desactivada</p>}
        {children}
      </fieldset>
    </Crew.Provider>
  );
}
export function ProgramScope({ id, children }: { id: string; children: React.ReactNode }) {
  const { canEdit } = useTeam(id);
  return <ViewMode.Provider value={!canEdit}>{children}</ViewMode.Provider>;
}
export function crew(data: Group) {
  return {
    people: [data.owner, ...data.members.filter((m) => m.active).map((m) => m.email)].filter(
      Boolean,
    ),
    places: [data.front].filter(Boolean),
  };
}
type Portfolio = {
  id: string;
  projects: { name: string; id: string; location: string | null }[];
  choose: (id: string) => Promise<void>;
};
export function Team({ id, projects, choose }: Portfolio) {
  const { data, write, feedback, current } = useTeam(id);
  const person = useShelf('profile', { name: '', units: 'Métrico' }).data.name || 'Administración';
  const [search, filter] = useState('');
  const [invite, toggle] = useState(false);
  const rows = data.members.filter((m) =>
    [m.email, m.team, m.role].join(' ').toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <Crew.Provider value={crew(data)}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <article>
          <div className="station-tools">
            <h2>Directorio · {data.members.length + 1}</h2>
            {!current && (
              <button data-primary="" aria-expanded={invite} onClick={() => toggle(!invite)}>
                {invite ? 'Cancelar' : 'Invitar persona'}
              </button>
            )}
          </div>
          {invite && !current && (
            <Invite
              data={data}
              write={(value) => {
                const ok = write(value);
                if (ok) {
                  toggle(false);
                  filter('');
                }
                return ok;
              }}
            />
          )}
          {current && (
            <button onClick={() => write({ ...data, as: '' })}>Volver a administración</button>
          )}
          <p role="status">{feedback}</p>

          <input
            type="search"
            aria-label="Buscar en el directorio"
            placeholder="Buscar correo, equipo o rol"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          {!search && (
            <div className="roster-row">
              <Initials name={person} />
              <div>
                <strong>{person}</strong>
                <p>{data.org}</p>
              </div>
            </div>
          )}
          {rows.map((m) => (
            <MemberRow key={m.email} member={m} data={data} write={write} self={current === m} />
          ))}
          {!rows.length && (
            <p>
              {search
                ? 'No se encontraron coincidencias.'
                : 'Invita a quienes supervisan, registran o consultan el avance.'}
            </p>
          )}
        </article>
        <Settings id={id} projects={projects} choose={choose} />
      </div>
    </Crew.Provider>
  );
}
function Settings({ id, projects, choose }: Portfolio) {
  const { data, write, current, feedback } = useTeam(id);
  const user = useShelf('profile', { name: '', units: 'Métrico' });
  return (
    <aside>
      <h2>{data.org || 'Espacio de trabajo'}</h2>
      <p>{[data.stage, data.front, data.owner].filter(Boolean).join(' · ')}</p>
      <details className="station-panel">
        {' '}
        <summary>Portafolio · {projects.length}</summary>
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
      </details>
      <details className="station-panel">
        <summary>Espacio personal</summary>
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
      </details>
      {!current && (
        <details className="station-panel">
          <summary>Datos de obra</summary>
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
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input disabled={!!current} name={key} defaultValue={data[key]} maxLength={100} />
              </label>
            ))}
            <PersonPicker name="owner" label="Responsable" initial={data.owner} />
            <button>Guardar obra</button>
            <p role="status">{feedback}</p>
          </form>
        </details>
      )}
      <details className="station-panel">
        <summary>Permisos y acceso</summary>
        <p>
          Consulta solo permite leer. Campo habilita registros y comentarios. Supervisión también
          aprueba y gestiona costos. Los perfiles solo se aplican a este dispositivo.
        </p>
      </details>
    </aside>
  );
}
function MemberRow({
  member: m,
  data,
  write,
  self,
}: {
  member: Member;
  data: Group;
  write: (value: Group) => boolean;
  self: boolean;
}) {
  function change(patch: Partial<Member>) {
    write({ ...data, members: data.members.map((row) => (row === m ? { ...m, ...patch } : row)) });
  }
  return (
    <section>
      <div className="roster-row">
        <Initials name={m.email} />
        <div>
          <strong>{m.email}</strong>
          <p>
            {[
              m.team?.trim().toLowerCase() === m.role.toLowerCase() ? null : m.team,
              m.role,
              self ? 'Tu perfil' : m.active ? 'Activo' : 'Invitación pendiente',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      {!data.as && (
        <details className="station-panel">
          <summary>Gestionar acceso</summary>
          <p>{date(m.at)} · Solo en este dispositivo</p>
          <label>
            Rol de {m.email}
            <select value={m.role} onChange={(e) => change({ role: e.target.value })}>
              <Roles />
            </select>
          </label>
          <div className="station-tools mt-3">
            {m.active ? (
              <button onClick={() => write({ ...data, as: m.email })}>Ver como miembro</button>
            ) : (
              <button onClick={() => change({ active: true })}>Activar en este dispositivo</button>
            )}
            <button
              onClick={() => write({ ...data, members: data.members.filter((row) => row !== m) })}
            >
              {m.active ? 'Retirar del equipo' : 'Revocar invitación'}
            </button>
          </div>
        </details>
      )}
    </section>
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
      <p>La invitación se guarda aquí. No se enviará ningún correo.</p>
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
