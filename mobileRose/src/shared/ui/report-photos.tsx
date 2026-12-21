import { PhotoInk } from './photo-ink';
import { useWorkspace } from '@/shared/workspace/provider';
import { annotate, artist } from '@/shared/workspace/marks';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, View, Image, Pressable, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/shared/theme/theme-provider';
import type { Report, Attachment } from '@/shared/workspace/model';
import { preview, release } from '@/shared/workspace/storage';
import { Button } from './button';
import { AppText } from './text';
import { dateLabel } from './section';

function LocalPhoto({
  file,
  thumbnail = false,
  onSize,
}: {
  file: Attachment;
  thumbnail?: boolean;
  onSize?: (ratio: number) => void;
}) {
  const [url, set] = useState<string | null>(Platform.OS === 'web' ? null : file.uri);
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let active = true;
    let resource: string | null = null;
    void preview(file)
      .then((uri) => {
        if (!active) {
          if (uri) release(uri);
          return;
        }
        resource = uri;
        set(uri);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      if (resource) release(resource);
    };
  }, [file]);
  if (failed) return <AppText tone="danger">Foto no disponible</AppText>;
  if (!url) return <AppText>Cargando foto…</AppText>;
  return (
    <Image
      accessibilityLabel={file.name}
      source={{ uri: url }}
      onLoad={(e) => onSize?.(e.nativeEvent.source.width / e.nativeEvent.source.height)}
      onError={() => fail(true)}
      resizeMode={thumbnail ? 'cover' : 'contain'}
      style={{ width: '100%', height: '100%' }}
    />
  );
}
function InkTools({
  file,
  report,
  drawing,
  draw,
  hide,
  toggle,
  ratio,
}: {
  file: Attachment;
  report: Report;
  drawing: boolean;
  draw: (v: boolean) => void;
  hide: boolean;
  toggle: (v: boolean) => void;
  ratio: number;
}) {
  const { state, commit } = useWorkspace();
  const author = artist(state);
  const marks = file.marks ?? [];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
      {!!author && (
        <Button
          label={drawing ? 'Terminar' : 'Marcar'}
          disabled={!ratio}
          variant={drawing ? 'primary' : 'secondary'}
          onPress={() => {
            toggle(false);
            draw(!drawing);
          }}
        />
      )}
      {drawing && (
        <Button
          variant="secondary"
          label="Deshacer"
          disabled={marks.at(-1)?.author !== author}
          onPress={() => commit((s) => annotate(s, report, file, null))}
        />
      )}
      {!drawing && marks.length > 0 && (
        <Button
          variant="secondary"
          label={hide ? 'Ver marcas' : 'Ver original'}
          onPress={() => toggle(!hide)}
        />
      )}
    </View>
  );
}
function ZoomPhoto({ file, report }: { file: Attachment; report: Report }) {
  const { commit } = useWorkspace();
  const [ratio, setRatio] = useState(0);
  const [drawing, draw] = useState(false);
  const [hide, toggle] = useState(false);
  const marks = file.marks ?? [];

  const [size, resize] = useState({ width: 0, height: 0 });
  const [zoom, set] = useState(1);
  const x = useRef<ComponentRef<typeof ScrollView>>(null);
  const y = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef({ x: 0, y: 0 });
  const target = useRef({ x: 0, y: 0 });
  function magnify(value: number) {
    const ratio = value / zoom;
    const left = (offset.current.x + size.width / 2) * ratio - size.width / 2;
    const top = (offset.current.y + size.height / 2) * ratio - size.height / 2;
    target.current = { x: Math.max(0, left), y: Math.max(0, top) };
    set(value);
  }
  return (
    <>
      <View style={{ flex: 1 }} onLayout={(e) => resize(e.nativeEvent.layout)}>
        {size.width > 0 && (
          <ScrollView
            ref={x}
            scrollEnabled={!drawing}
            onContentSizeChange={() =>
              x.current?.scrollTo({ x: target.current.x, animated: false })
            }
            onScroll={(event) => {
              offset.current.x = event.nativeEvent.contentOffset.x;
            }}
            scrollEventThrottle={16}
            horizontal
            nestedScrollEnabled
            contentContainerStyle={{ height: size.height }}
          >
            <ScrollView
              ref={y}
              scrollEnabled={!drawing}
              onContentSizeChange={() =>
                y.current?.scrollTo({ y: target.current.y, animated: false })
              }
              onScroll={(event) => {
                offset.current.y = event.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
              nestedScrollEnabled
              style={{ width: size.width * zoom }}
            >
              <View style={{ height: size.height * zoom, width: size.width * zoom }}>
                <LocalPhoto file={file} onSize={setRatio} />
                {!!ratio && !hide && (
                  <PhotoInk
                    frame={{ height: size.height * zoom, width: size.width * zoom }}
                    ratio={ratio}
                    marks={marks}
                    draw={
                      drawing
                        ? (points) => commit((s) => annotate(s, report, file, points))
                        : undefined
                    }
                  />
                )}
              </View>
            </ScrollView>
          </ScrollView>
        )}
      </View>
      <InkTools
        file={file}
        report={report}
        drawing={drawing}
        draw={draw}
        hide={hide}
        toggle={toggle}
        ratio={ratio}
      />
      {drawing ? (
        <AppText variant="small" tone="muted">
          {marks.length === 48
            ? 'Límite de 48 trazos'
            : 'Toca para rodear o arrastra para dibujar · Guardado automático'}
        </AppText>
      ) : (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          {[1, 2, 3].map((value) => (
            <Button
              key={value}
              variant={value === zoom ? 'primary' : 'secondary'}
              label={value === 1 ? 'Ajustar' : value + '×'}
              onPress={() => magnify(value)}
            />
          ))}
        </View>
      )}
    </>
  );
}
export function ReportPhotos({ report }: { report: Report }) {
  const { colors } = useTheme();
  const [position, select] = useState<number | null>(null);
  const photos = report.files.filter((f) => f.image);
  const first = photos[0];
  if (!first) return null;
  const index = Math.min(position ?? 0, photos.length - 1);
  const current = photos[index]!;
  const label = photos.length === 1 ? 'Ver foto' : 'Ver ' + photos.length + ' fotos';
  const close = () => select(null);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ' de ' + report.title}
        onPress={() => select(0)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          backgroundColor: colors.raised,
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        <View style={{ width: 100, height: 80 }}>
          <LocalPhoto key={first.uri} file={first} thumbnail />
        </View>
        <AppText variant="label" tone="primary">
          {label}
        </AppText>
      </Pressable>
      {position !== null && (
        <Modal onRequestClose={close} animationType="fade">
          <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas, padding: 14, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <AppText variant="heading" numberOfLines={1}>
                  {report.title}
                </AppText>
                <AppText variant="small" tone="muted">
                  {[report.authorName, dateLabel(report.date)].filter(Boolean).join(' · ')}
                </AppText>
              </View>
              <Button label="Cerrar foto" variant="quiet" onPress={close} />
            </View>
            <ZoomPhoto report={report} key={current.uri} file={current} />
            <AppText numberOfLines={3}>{report.note}</AppText>
            {photos.length > 1 && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Button
                  variant="secondary"
                  label="Anterior"
                  disabled={!index}
                  onPress={() => select(index - 1)}
                />
                <AppText accessibilityLiveRegion="polite">
                  {index + 1} / {photos.length}
                </AppText>
                <Button
                  variant="secondary"
                  label="Siguiente"
                  disabled={index === photos.length - 1}
                  onPress={() => select(index + 1)}
                />
              </View>
            )}
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
