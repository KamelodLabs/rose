import { FirstProject, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Journal } from '../field-journal';
export const metadata = { title: 'Alertas' };
export default async function AlertasPage() {
  const work = await workspace();
  return work ? (
    <Journal key={work.id} type="alerta" work={work} />
  ) : (
    <FirstProject save={saveProject} />
  );
}
