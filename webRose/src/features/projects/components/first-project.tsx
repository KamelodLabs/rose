import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import type { SaveAction } from '../model/project';
import { ProjectForm } from './project-form';

/**
 * What a module shows while there is no obra: what an obra is for, and the form to create the
 * first one, which then stands in view.
 */
export function FirstProject({ save }: { save: SaveAction }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="primera-obra-title">
      <div className="rise max-w-md">
        <span className="flex h-10 w-10 items-center justify-center rounded-control border border-line text-muted">
          <Icon name="facade" size={20} />
        </span>
        <h2 id="primera-obra-title" className="mt-4 text-base font-semibold text-ink">
          Da de alta tu obra
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Todo se guarda por obra. Con el nombre es suficiente para empezar. Después podrás
          registrar avances, documentar incidencias o importar el programa desde Excel.
        </p>
        <div className="mt-4">
          <ProjectForm save={save} />
        </div>
      </div>
    </Card>
  );
}
