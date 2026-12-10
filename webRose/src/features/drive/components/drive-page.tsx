import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Table, Td, Th, Tr } from '@/shared/ui/table';
import {
  permissionTone,
  type ActivityItem,
  type DocumentItem,
  type DriveIndex,
  type Folder,
} from '../model/drive';

function FolderCard({ folder, featured = false }: { folder: Folder; featured?: boolean }) {
  return (
    <Card
      as="article"
      aria-labelledby={`${folder.id}-title`}
      className={cn('flex flex-col p-4', featured && 'md:col-span-2 xl:col-span-2')}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-control bg-context text-on-context">
          <Icon name="folder" size={20} />
        </span>
        <Badge tone={permissionTone[folder.permission]} icon="shield-check">
          {folder.permission}
        </Badge>
      </div>
      <h3 id={`${folder.id}-title`} className="mt-3 text-sm font-semibold text-ink">
        {folder.name}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">{folder.detail}</p>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/80 pt-3 text-[11px] text-muted">
        <span className="numeric font-mono">{folder.files}</span>
        <span>{folder.updated}</span>
      </div>
      <a
        href="#documentos"
        className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-on-context hover:underline"
      >
        Ver contenido
        <Icon name="arrow-right" size={12} />
      </a>
    </Card>
  );
}

function DocumentRow({ document }: { document: DocumentItem }) {
  return (
    <Tr>
      <Td>
        <span className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control bg-raised text-muted">
            <Icon name="file-text" size={14} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-ink">{document.name}</span>
            <span className="mt-0.5 block text-[11px] text-muted">{document.kind}</span>
          </span>
        </span>
      </Td>
      <Td className="numeric font-mono text-[11px] text-muted">{document.version}</Td>
      <Td className="text-[12px] text-muted">{document.owner}</Td>
      <Td>
        <Badge tone={permissionTone[document.permission]}>{document.permission}</Badge>
      </Td>
      <Td className="whitespace-nowrap text-right text-[11px] text-muted">{document.updated}</Td>
    </Tr>
  );
}

function DocumentsSection({
  projectName,
  documents,
}: {
  projectName: string;
  documents: DocumentItem[];
}) {
  return (
    <Card
      id="documentos"
      className="overflow-hidden xl:col-span-8"
      aria-labelledby="documentos-title"
    >
      <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="documentos-title" className="text-base font-semibold text-ink">
            Documentos recientes
          </h2>
          <p className="mt-1 text-xs text-muted">Planos, evidencia y actas de {projectName}.</p>
        </div>
        <Badge tone="neutral">{documents.length} archivos</Badge>
      </div>
      <div className="px-5 pb-2">
        <Table caption="Documentos recientes con versión, responsable, permiso y actualización">
          <thead>
            <tr>
              <Th>Archivo</Th>
              <Th>Versión</Th>
              <Th>Responsable</Th>
              <Th>Permiso</Th>
              <Th className="text-right">Actualizado</Th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <DocumentRow key={document.id} document={document} />
            ))}
          </tbody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/80 px-5 py-3">
        <p className="text-[11px] text-muted">
          Los permisos son de demostración. La autorización real depende de apiRose.
        </p>
        <DemoAction
          label="Abrir carpeta"
          size="sm"
          variant="ghost"
          iconAfter="arrow-right"
          message="La navegación de carpetas se habilita al conectar apiRose."
        />
      </div>
    </Card>
  );
}

function ActivitySection({ activity }: { activity: ActivityItem[] }) {
  return (
    <Card className="p-5 xl:col-span-4" aria-labelledby="actividad-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="actividad-title" className="text-base font-semibold text-ink">
            Actividad reciente
          </h2>
          <p className="mt-1 text-xs text-muted">Movimientos locales de demostración.</p>
        </div>
        <Icon name="clock" size={16} className="text-muted" />
      </div>
      <ul className="mt-4 divide-y divide-line/80">
        {activity.map((item) => (
          <li key={item.id} className="py-3 first:pt-0 last:pb-0">
            <p className="text-[12px] leading-relaxed text-ink">
              <span className="font-medium">{item.actor}</span>{' '}
              <span className="text-muted">{item.action}</span>{' '}
              <span className="font-medium text-ink">{item.target}</span>
            </p>
            <p className="mt-1 text-[11px] text-muted">{item.time}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-control border border-line bg-raised p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
          <Icon name="shield-check" size={14} className="text-success" />
          Evidencia local
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
          Esta vista no verifica inmutabilidad ni firmas. Es una representación de demostración.
        </p>
      </div>
    </Card>
  );
}

/**
 * The obra's evidence before anything is reported: it comes out of the field reports (DEC-021),
 * photos, notes and where they were taken, so a new obra starts with none.
 */
function NoEvidence({ projectName }: { projectName: string }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="sin-evidencia-title">
      <div className="rise max-w-xl">
        <span className="flex h-10 w-10 items-center justify-center rounded-control border border-line text-muted">
          <Icon name="folder" size={20} />
        </span>
        <h2 id="sin-evidencia-title" className="mt-4 text-base font-semibold text-ink">
          Aún no hay evidencia de {projectName}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          La evidencia sale de lo que se reporta en campo: cada foto, nota y ubicación queda aquí,
          en la obra donde se tomó, con quién la subió y cuándo.
        </p>
      </div>
    </Card>
  );
}

type DrivePageProps = {
  /** The obra in view: its evidence is its own. */
  projectName: string;
  drive: DriveIndex;
};

export function DrivePage({ projectName, drive }: DrivePageProps) {
  const empty = drive.folders.length + drive.documents.length + drive.activity.length === 0;
  if (empty) {
    return (
      <div className="flex flex-col gap-6 lg:gap-8">
        <PageHeader
          title="Evidencia de obra"
          actions={
            <ButtonLink href="/campo" variant="secondary" icon="workflow">
              Ver campo
            </ButtonLink>
          }
        />
        <NoEvidence projectName={projectName} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Evidencia de obra"
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="folder" size={13} />
            {drive.documents.length} archivos recientes · {drive.folders.length} carpetas
          </span>
        }
        actions={
          <>
            <ButtonLink href="/campo" variant="secondary" icon="workflow">
              Ver campo
            </ButtonLink>
            <DemoAction
              label="Subir archivo"
              icon="upload"
              variant="primary"
              message="La carga de archivos requiere apiRose y almacenamiento conectado. No se subió nada."
            />
          </>
        }
      />

      <section aria-labelledby="carpetas-title" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="carpetas-title" className="text-base font-semibold text-ink">
              Carpetas
            </h2>
            <p className="mt-1 text-xs text-muted">Estructura de documentos de la obra.</p>
          </div>
          <Badge tone="neutral">{drive.folders.length} carpetas</Badge>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {drive.folders.map((folder, index) => (
            <FolderCard key={folder.id} folder={folder} featured={index === 0} />
          ))}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <DocumentsSection projectName={projectName} documents={drive.documents} />
        <ActivitySection activity={drive.activity} />
      </div>
    </div>
  );
}
