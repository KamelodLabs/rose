import { useState } from 'react';
import { Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import { answer } from '@/shared/workspace/model';
import { PageHeader } from '@/shared/ui/page-header';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Card } from '@/shared/ui/card';
import { Screen, Stack } from '@/shared/ui/screen';
import { Input } from '@/shared/ui/input';

export function AssistantScreen() {
  const { task } = useWorkspace();
  return <LocalAgent key={task.title} />;
}

function LocalAgent() {
  const { project, task } = useWorkspace();
  const router = useRouter();
  const [prompt, setPrompt] = useState('');
  const [query, setQuery] = useState('Resumen');
  function ask(value: string) {
    Keyboard.dismiss();
    setQuery(value.trim());
    setPrompt('');
  }
  return (
    <Screen>
      <PageHeader
        title="Dosp"
        meta={project.name + '   /   ' + task.title}
        description="Consulta la bitácora local: avances, bloqueos y evidencias."
      />
      <Input
        label="Consulta"
        value={prompt}
        onChangeText={setPrompt}
        placeholder="¿Qué avance hay?"
        returnKeyType="send"
        onSubmitEditing={() => {
          if (prompt.trim()) ask(prompt);
        }}
      />
      <Button label="Consultar" disabled={!prompt.trim()} onPress={() => ask(prompt)} />
      <Card tone="soft">
        <Stack>
          <AppText variant="heading">{query}</AppText>
          <AppText accessibilityLiveRegion="polite">{answer(project, query)}</AppText>
          <Button
            label="Fuente: plan de obra"
            variant="secondary"
            onPress={() => router.push('/programa')}
          />
          <Button
            label="Fuente: reportes y archivos"
            variant="secondary"
            onPress={() => router.push('/drive')}
          />
        </Stack>
      </Card>
      <Button label="Reportar en campo" onPress={() => router.push('/campo')} />
      {['Resumen', 'Bloqueos', 'Evidencias'].map((s) => (
        <Button key={s} label={s} variant="quiet" onPress={() => ask(s)} />
      ))}
    </Screen>
  );
}
