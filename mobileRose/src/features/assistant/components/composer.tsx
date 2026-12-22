import { themes } from '@/shared/theme/theme';
import { useState } from 'react';
import { View, Pressable, TextInput } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { Icon } from '@/shared/ui/icon';
import { Dictate } from '@/shared/ui/dictate';
import { AppText } from '@/shared/ui/text';
import { Row } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { intent, kinds, type Kind } from '@/shared/workspace/agent';

const charcoal = themes.dark.colors;
const tools: Kind[] = ['aviso', 'informe', 'meta', 'fecha', 'visita', 'memoria', 'equipo'];
export function Composer({
  send,
  compact,
  draft,
  queryOnly = false,
}: {
  compact: boolean;
  draft?: { text: string; write: (value: string) => void };
  queryOnly?: boolean;
  send: (type: Kind, value: string) => void;
}) {
  const { colors, fonts } = useTheme();
  const [open, set] = useState(false);
  const [focused, focus] = useState(false);
  const [local, setLocal] = useState('');
  const { text, write } = draft ?? { text: local, write: setLocal };
  function submit(kind: Kind, value: string) {
    set(false);
    write('');
    send(kind, value.trim());
  }
  return (
    <View
      style={{
        padding: 12,
        backgroundColor: colors.surface,
        borderTopColor: colors.line,
        borderTopWidth: 1,
        gap: 8,
      }}
    >
      {!compact && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['Bloqueos', 'Evidencias', 'Resumen'].map((label) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => send('consulta', label)}
              style={({ pressed }) => ({
                paddingHorizontal: 10,
                minHeight: 44,
                justifyContent: 'center',
                backgroundColor: pressed ? colors.context : colors.raised,
                borderRadius: 18,
              })}
            >
              <AppText variant="label" tone="primary">
                {label}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          borderWidth: 1,
          backgroundColor: charcoal.raised,
          borderColor: focused ? charcoal.focus : charcoal.controlLine,
          boxShadow: focused ? '0 0 0 3px ' + colors.focus : '0 3px 10px rgba(0,0,0,.12)',
          borderRadius: 16,
          padding: 5,
        }}
      >
        {!queryOnly && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Acciones de Dosp"
            onPress={() => set(true)}
            style={{ padding: 12 }}
          >
            <Icon name="plus" color={charcoal.muted} />
          </Pressable>
        )}
        <TextInput
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          accessibilityLabel="Consulta"
          value={text}
          placeholder={queryOnly ? 'Pregunta sobre la obra' : 'Pregunta o pide una acción'}
          placeholderTextColor={charcoal.muted}
          returnKeyType="send"
          onSubmitEditing={() => {
            if (text.trim()) submit(intent(text.trim()), text);
          }}
          onChangeText={write}
          style={{
            flex: 1,
            minHeight: 44,
            fontFamily: fonts.sans,
            fontSize: 16,
            color: charcoal.ink,
          }}
        />
        <Dictate value={text} limit={1200} onChange={write} tint={charcoal.muted} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Consultar"
          disabled={!text.trim()}
          onPress={() => submit(intent(text.trim()), text)}
          style={{
            backgroundColor: charcoal.primary,
            opacity: text.trim() ? 1 : 0.55,
            borderRadius: 24,
            padding: 12,
          }}
        >
          <View style={{ transform: [{ rotate: '-90deg' }] }}>
            <Icon name="arrow-right" color={charcoal.onPrimary} />
          </View>
        </Pressable>
      </View>
      {open && (
        <Sheet title="Acciones de Dosp" close={() => set(false)}>
          {tools.map((kind) => (
            <Row key={kind} label={kinds[kind]} onPress={() => submit(kind, text)} />
          ))}
        </Sheet>
      )}
    </View>
  );
}
