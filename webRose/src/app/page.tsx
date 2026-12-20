import { ProjectForm, saveProject } from '@/features/projects';
import { Desk } from './desk';
import { workspace } from './workspace';
export const metadata = { title: 'Dosp' };
export default async function HomePage() {
  const work = await workspace();
  return (
    <Desk
      work={work}
      welcome={
        work ? null : (
          <div className="site-create">
            <ProjectForm save={saveProject} />
          </div>
        )
      }
    />
  );
}
