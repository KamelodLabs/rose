import { RouteOutlet } from '../route-outlet';
import { FirstProject, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Journal } from '../field-journal';
export const metadata = { title: 'Alertas' };
export default function AlertasPage() {
  return (
    <RouteOutlet>
      <LocalAlertasPage />
    </RouteOutlet>
  );
}
async function LocalAlertasPage() {
  const work = await workspace();
  return work ? (
    <Journal key={work.id} type="alerta" work={work} />
  ) : (
    <FirstProject save={saveProject} />
  );
}
