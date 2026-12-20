import { FirstProject, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Journal } from '../field-journal';
export const metadata = { title: 'Campo' };
export default async function CampoPage() {
  const work = await workspace();
  return work ? (
    <Journal key={work.id} type="campo" work={work} />
  ) : (
    <FirstProject save={saveProject} />
  );
}
