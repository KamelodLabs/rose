import { RouteOutlet } from '../route-outlet';
import { FirstProject, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Journal } from '../field-journal';
export const metadata = { title: 'Campo' };
export default function CampoPage(props: PageProps<'/campo'>) {
  return (
    <RouteOutlet>
      <LocalCampoPage {...props} />
    </RouteOutlet>
  );
}
async function LocalCampoPage({ searchParams }: PageProps<'/campo'>) {
  const work = await workspace();
  const { actividad } = await searchParams;
  const target = typeof actividad === 'string' ? actividad : '';
  return work ? (
    <Journal key={work.id + target} target={target} type="campo" work={work} />
  ) : (
    <FirstProject save={saveProject} />
  );
}
