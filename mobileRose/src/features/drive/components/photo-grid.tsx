import { useState } from 'react';
import { Image, Pressable, View, Platform } from 'react-native';
import { File } from 'expo-file-system';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Stack, useWideWorkspace } from '@/shared/ui/screen';
import { Sheet } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { useWorkspace } from '@/shared/workspace/provider';
import type { Indexed } from '@/shared/workspace/library';
import { Choices } from '@/shared/ui/section';
import { PhotoInk } from '@/shared/ui/photo-ink';
import { markAuthors, photoReport } from './photo-report';
type Props = { items: Indexed[]; all: Indexed[]; selected: string; inspect: (uri: string) => void };
function ProofImage({
  file,
  ratio,
  marked,
  load,
}: {
  file: Indexed['file'];
  ratio: number;
  marked: boolean;
  load: (value: number) => void;
}) {
  const [width, size] = useState(0);
  const [failed, fail] = useState(false);
  if (failed)
    return <AppText tone="danger">No se pudo abrir {file.name}. Retírala de la selección.</AppText>;
  return (
    <View style={{ height: 165, width: '100%' }} onLayout={(e) => size(e.nativeEvent.layout.width)}>
      <Image
        accessibilityLabel={file.name}
        source={{ uri: file.uri }}
        resizeMode="contain"
        style={{ height: '100%', width: '100%' }}
        onLoad={(e) => load(e.nativeEvent.source.width / e.nativeEvent.source.height)}
        onError={() => fail(true)}
      />
      {marked && !!file.marks?.length && width > 0 && ratio > 0 && (
        <PhotoInk ratio={ratio} frame={{ width, height: 165 }} marks={file.marks} />
      )}
    </View>
  );
}
function Proof({ items, name, close }: { items: Indexed[]; name: string; close: () => void }) {
  const [title, set] = useState('Informe fotográfico');
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  const [mode, choose] = useState('Originales');
  const [ratios, loaded] = useState(new Map<string, number>());
  const annotated = items.filter(({ file }) => file.marks?.length).length;
  const marked = mode === 'Con marcas' && annotated > 0;
  const ready = items.every(({ file }) => ratios.has(file.uri));
  async function print() {
    wait(true);
    tell('');
    try {
      const { printAsync } = await import('expo-print');
      const html = photoReport(name, title, items, {
        read: (uri) => new File(uri).base64Sync(),
        ratios: marked ? ratios : undefined,
      });
      await printAsync({ html });
    } catch (error) {
      tell(
        error instanceof Error && error.message === 'format'
          ? 'Para imprimir elige fotos JPEG, PNG o WebP.'
          : 'No se confirmó la impresión. Revisa las fotos o elige un grupo más pequeño.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <Sheet title="Preparar informe" close={close}>
      <Input label="Título del informe" value={title} onChangeText={set} maxLength={100} />
      <AppText>
        {name} · {items.length} {items.length === 1 ? 'foto' : 'fotos'}
      </AppText>
      {annotated > 0 && (
        <Choices options={['Originales', 'Con marcas']} value={mode} select={choose} />
      )}
      <Button
        label={busy ? 'Preparando…' : 'Imprimir o guardar PDF'}
        disabled={!ready || busy || !title.trim() || !items.length}
        onPress={print}
      />
      {!!message && <AppText tone="danger">{message}</AppText>}
      {items.map(({ file, task, report }, i) => (
        <Stack key={file.uri}>
          <ProofImage
            file={file}
            marked={marked}
            ratio={ratios.get(file.uri) ?? 0}
            load={(ratio) => loaded((prev) => new Map(prev).set(file.uri, ratio))}
          />
          <AppText variant="heading">
            {i + 1}. {task?.title || file.name}
          </AppText>
          {marked && !!file.marks?.length && <AppText>{markAuthors(file)}</AppText>}
          <AppText>{report?.note}</AppText>
        </Stack>
      ))}
    </Sheet>
  );
}
function Photo({
  item,
  active,
  check,
  open,
}: {
  item: Indexed;
  active: boolean;
  check: boolean;
  open: () => void;
}) {
  const { colors } = useTheme();
  const { file, task } = item;
  return (
    <Pressable
      accessibilityRole={check ? 'checkbox' : 'button'}
      accessibilityLabel={file.name}
      accessibilityState={check ? { checked: active } : { selected: active }}
      onPress={open}
      style={{ gap: 4 }}
    >
      <Image
        source={{ uri: file.uri }}
        style={{
          width: '100%',
          aspectRatio: 1.3,
          borderRadius: 8,
          borderWidth: active ? 4 : 0,
          borderColor: colors.onContext,
        }}
      />
      {check && (
        <View
          style={{
            position: 'absolute',
            top: 6,
            left: 6,
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: active ? colors.onContext : colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {active && <AppText tone="onPrimary">✓</AppText>}
        </View>
      )}
      <AppText variant="small" numberOfLines={1}>
        {task?.title || file.name}
      </AppText>
    </Pressable>
  );
}
function grouped(items: Indexed[]) {
  const groups = new Map<string, Indexed[]>();
  for (const item of items) {
    const day = item.date ? new Date(item.date).toLocaleDateString('es-MX') : 'Sin fecha';
    groups.set(day, [...(groups.get(day) ?? []), item]);
  }
  return Array.from(groups);
}
export function PhotoGrid({ items, all, selected, inspect }: Props) {
  const { project } = useWorkspace();
  const wide = useWideWorkspace();
  const [keys, set] = useState<string[]>([]);
  const [check, select] = useState(false);
  const [preview, show] = useState(false);
  const lookup = new Map(all.map((i) => [i.file.uri, i]));
  const chosen = keys.flatMap((k) => lookup.get(k) ?? []);
  function open(uri: string) {
    if (!check) return inspect(uri);
    set((prev) => (prev.includes(uri) ? prev.filter((k) => k !== uri) : [...prev, uri]));
  }
  return (
    <Stack>
      {Platform.OS !== 'web' && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Button
            fullWidth={false}
            variant="secondary"
            label={check ? 'Cancelar' : 'Seleccionar fotos'}
            onPress={() => {
              select(!check);
              set([]);
            }}
          />
          {check && (
            <Button
              fullWidth={false}
              disabled={!chosen.length}
              label={'Preparar informe · ' + chosen.length}
              onPress={() => show(true)}
            />
          )}
        </View>
      )}
      {grouped(items).map(([day, rows]) => (
        <Stack key={day}>
          <AppText variant="heading">{day}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {rows.map((item) => (
              <View key={item.file.uri} style={{ width: wide ? '31%' : '48%' }}>
                <Photo
                  item={item}
                  active={check ? keys.includes(item.file.uri) : selected === item.file.uri}
                  check={check}
                  open={() => open(item.file.uri)}
                />
              </View>
            ))}
          </View>
        </Stack>
      ))}
      {preview && <Proof items={chosen} name={project.name} close={() => show(false)} />}
    </Stack>
  );
}
