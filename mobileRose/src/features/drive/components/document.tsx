import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import type { Attachment } from '@/shared/workspace/model';
import { preview, release } from '@/shared/workspace/storage';
export function Document({ file }: { file: Attachment }) {
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (open) release(open);
    },
    [open],
  );
  async function view() {
    setError(false);
    if (open) {
      setOpen(null);
      return;
    }
    try {
      setOpen(await preview(file));
    } catch {
      setError(true);
    }
  }
  return (
    <Stack>
      <Button
        icon={file.image ? 'image' : 'file-text'}
        variant="secondary"
        label={file.name}
        onPress={view}
      />
      {open && (
        <Image
          accessibilityLabel={file.name}
          source={{ uri: open }}
          resizeMode="contain"
          style={{ height: 240, width: '100%' }}
          onError={() => setError(true)}
        />
      )}
      {error && <AppText tone="danger">Archivo no disponible o sin visor compatible.</AppText>}
    </Stack>
  );
}
