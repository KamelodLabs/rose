import { useState } from 'react';
import { Screen } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { Row } from '@/shared/ui/section';
import { Orb } from '@/shared/ui/orb';
import { enterPersonal, enterInvitation, team } from './coordination';
import type { Workspace } from './model';
type Props = { state: Workspace; choose: (s: Workspace) => void; dirty: boolean };
function Invitations({ state, choose }: Pick<Props, 'state' | 'choose'>) {
  const [query, set] = useState('');
  const matches = state.projects
    .flatMap((p, index) =>
      (team(p) ?? []).filter((m) => !m.suspended).map((member) => ({ p, index, member })),
    )
    .filter(({ p, member }) =>
      [p.name, p.site?.organization, member.name, member.company]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    );
  return (
    <>
      <Input
        label="Buscar invitación"
        placeholder="Obra, organización o nombre"
        value={query}
        onChangeText={set}
      />
      {matches.map(({ p, member: m, index }) => (
        <Row
          key={index + '-' + m.id}
          label={m.name + ' · ' + p.name}
          detail={[
            p.site?.organization,
            m.company,
            m.role === 'field' ? 'Ejecución' : m.role === 'reader' ? 'Lectura' : 'Revisión',
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => choose(enterInvitation(state, index, m.id!))}
        />
      ))}
      {!matches.length && (
        <AppText>
          No hay invitaciones que coincidan. El perfil personal puede añadir integrantes en Equipo.
        </AppText>
      )}
    </>
  );
}
export function LocalEntry({ state, choose, dirty }: Props) {
  const [mode, set] = useState('Inicio');
  return (
    <Screen>
      <Orb size={88} />
      <AppText variant="title">{mode === 'Inicio' ? 'Entrar a Duspine' : mode}</AppText>
      <AppText tone="muted">
        Perfiles locales de este dispositivo. Los cambios se guardan en la obra elegida.
      </AppText>
      {state.invitationEnded && (
        <AppText accessibilityRole="alert">
          Cambió tu acceso a la obra. Elige una invitación vigente para continuar.
        </AppText>
      )}
      {dirty && (
        <AppText tone="danger" accessibilityRole="alert">
          No se guardó el cierre de sesión. Revisa el espacio disponible y vuelve a intentarlo.
        </AppText>
      )}
      {mode === 'Inicio' ? (
        <>
          <Button
            label="Continuar con mi perfil personal"
            onPress={() => choose(enterPersonal(state))}
          />
          <Button
            label="Entrar por invitación"
            variant="secondary"
            onPress={() => set('Invitaciones')}
          />
          <Button
            label="Recuperar acceso"
            variant="quiet"
            onPress={() => set('Recuperar acceso')}
          />
        </>
      ) : (
        <>
          {mode === 'Invitaciones' ? (
            <Invitations state={state} choose={choose} />
          ) : (
            <>
              <AppText>
                Recupera el perfil personal de este dispositivo. Se conservarán tus obras y
                borradores. Si trabajas como invitado, selecciona de nuevo tu obra y tu nombre.
              </AppText>
              <Button
                label="Recuperar perfil personal"
                onPress={() => choose(enterPersonal(state))}
              />
              <Button
                label="Buscar mi invitación"
                variant="secondary"
                onPress={() => set('Invitaciones')}
              />
            </>
          )}
          <Button label="Volver" variant="quiet" onPress={() => set('Inicio')} />
        </>
      )}
    </Screen>
  );
}
