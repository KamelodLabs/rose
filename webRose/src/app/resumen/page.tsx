import { RouteOutlet } from '../route-outlet';
import { Control } from '../operations/control';
import { Finance } from '../operations/finance';
import { Documents } from '../operations/documents';
import Link from 'next/link';
import { Team } from '../operations/team';
import { FirstProject, chooseProject, getProjects, saveProject } from '@/features/projects';
import { workspace } from '../workspace';
import { Overview } from './overview';
export const metadata = { title: 'Resumen' };
export default function ResumenPage(props: PageProps<'/resumen'>) {
  return (
    <RouteOutlet>
      <LocalResumenPage {...props} />
    </RouteOutlet>
  );
}
async function LocalResumenPage({ searchParams }: PageProps<'/resumen'>) {
  const work = await workspace();
  if (!work) return <FirstProject save={saveProject} />;
  const { vista, archivo } = await searchParams;
  const tabs = [
    ['general', 'Resumen'],
    ['control', 'Control'],
    ['costos', 'Costos'],
    ['archivos', 'Archivos'],
    ['equipo', 'Equipo'],
  ] as const;
  return (
    <>
      <nav className="ops-tabs print:hidden lg:hidden" aria-label="Vistas de obra">
        {tabs.map(([key, title]) => (
          <Link
            key={key}
            href={'/resumen?vista=' + key}
            aria-current={(vista ?? 'general') === key ? 'page' : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      <div className="operations" key={work.id}>
        {vista === 'control' ? <Control work={work} /> : null}
        {vista === 'costos' ? <Finance work={work} /> : null}
        {vista === 'archivos' ? (
          <Documents work={work} target={typeof archivo === 'string' ? archivo : undefined} />
        ) : null}
        {vista === 'equipo' ? (
          <Team id={work.id} projects={await getProjects()} choose={chooseProject} />
        ) : null}
      </div>
      {!tabs.slice(1).some(([key]) => vista === key) ? (
        <Overview key={work.id} work={work} />
      ) : null}
    </>
  );
}
