import { Table, Td, Th, Tr } from '@/shared/ui/table';
import { activityEndDay, type WorkProgram } from '../model/program';
import { floatText, formatDayRange, formatMoney, progressText } from '../model/program-format';

/** The activities as a table: what the Gantt draws, readable without a pointer. */
export function ProgramTable({ program }: { program: WorkProgram }) {
  const { startsOn } = program.calendar;
  return (
    <details className="border-t border-line px-4 py-3">
      <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
        Ver las actividades como tabla
      </summary>
      <div className="mt-3 space-y-6">
        <Table caption="Actividades del programa con fechas, holgura, importe y avance programado">
          <thead>
            <tr>
              <Th>Actividad</Th>
              <Th>Ejecución</Th>
              <Th>Holgura</Th>
              <Th className="text-right">Importe</Th>
              <Th>Programado</Th>
            </tr>
          </thead>
          <tbody>
            {program.activities.map((activity) => (
              <Tr key={activity.id}>
                <Td className="min-w-[12rem] text-[13px] font-medium">{activity.name}</Td>
                <Td className="whitespace-nowrap text-[12px] text-muted">
                  {formatDayRange(activity.startDay, activityEndDay(activity), startsOn)}
                </Td>
                <Td className="min-w-[12rem] text-[12px] text-muted">
                  {floatText(activity, startsOn)}
                </Td>
                <Td numeric className="text-right">
                  {activity.cost === null ? '—' : formatMoney(activity.cost, true)}
                </Td>
                <Td className="min-w-[14rem] text-[12px] text-muted">
                  {progressText(activity, startsOn)}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </details>
  );
}
