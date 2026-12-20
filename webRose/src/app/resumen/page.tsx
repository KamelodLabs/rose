import { FirstProject, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Overview } from './overview';
export const metadata = { title: 'Resumen' };
export default async function ResumenPage() {
  const work = await workspace();
  return work ? <Overview key={work.id} work={work} /> : <FirstProject save={saveProject} />;
}
