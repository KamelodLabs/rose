import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { Button } from './button';
import { AppText } from './text';
import { Sheet } from './picker';

type Props = { disabled: boolean; context: string; accept: (uri: string) => void };
export function CapturePhoto({ disabled, context, accept }: Props) {
  const [visible, show] = useState(false);
  const [permissions, request] = useCameraPermissions();
  const [error, tell] = useState('');
  async function open() {
    try {
      const result = permissions?.granted ? permissions : await request();
      if (!result.granted) {
        tell('Permite el uso de la cámara o adjunta una foto existente.');
        return;
      }
      tell('');
      show(true);
    } catch {
      tell('La cámara no está disponible. Puedes adjuntar un archivo.');
    }
  }
  return (
    <>
      <Button
        icon="camera"
        label="Tomar foto"
        disabled={disabled}
        variant="secondary"
        onPress={() => void open()}
      />
      {!!error && <AppText accessibilityRole="alert">{error}</AppText>}
      {!!error && permissions?.canAskAgain === false && (
        <Button label="Abrir ajustes" variant="quiet" onPress={() => void Linking.openSettings()} />
      )}
      {visible && (
        <Sheet closeLabel="Cancelar" title={context} close={() => show(false)}>
          <Viewfinder
            accept={(uri) => {
              show(false);
              accept(uri);
            }}
          />
        </Sheet>
      )}
    </>
  );
}

function Viewfinder({ accept }: { accept: (uri: string) => void }) {
  const camera = useRef<CameraView>(null);
  const [uri, set] = useState('');
  const [ready, enable] = useState(false);
  const [failed, fail] = useState(false);
  const [front, flip] = useState(false);
  const [busy, wait] = useState(false);
  async function take() {
    if (!ready || busy) return;
    wait(true);
    try {
      const picture = await camera.current?.takePictureAsync({ quality: 0.72 });
      if (!picture?.uri) throw Error('No frame');
      enable(false);
      set(picture.uri);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ width: '100%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden' }}>
        {uri ? (
          <Image
            accessibilityLabel="Vista previa de la foto"
            source={{ uri }}
            resizeMode="contain"
            style={{ flex: 1 }}
          />
        ) : (
          <CameraView
            key={String(front)}
            ref={camera}
            style={{ flex: 1 }}
            facing={front ? 'front' : 'back'}
            onCameraReady={() => {
              enable(true);
              fail(false);
            }}
            onMountError={() => fail(true)}
          />
        )}
      </View>
      {failed && (
        <AppText accessibilityRole="alert">
          No se pudo tomar la foto. Cambia de cámara o vuelve a intentar.
        </AppText>
      )}
      {uri ? (
        <>
          <Button label="Usar foto" onPress={() => accept(uri)} />
          <Button variant="quiet" label="Repetir" onPress={() => set('')} />
        </>
      ) : (
        <>
          <Button
            icon="camera"
            label={busy ? 'Capturando…' : 'Capturar'}
            disabled={!ready || busy}
            onPress={() => void take()}
          />
          <Button
            variant="quiet"
            label="Cambiar cámara"
            disabled={busy}
            onPress={() => {
              enable(false);
              flip(!front);
            }}
          />
        </>
      )}
    </View>
  );
}
