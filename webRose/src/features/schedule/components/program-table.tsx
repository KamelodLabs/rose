import { formatPercent } from '@/shared/lib/format';
import { Table, Td, Th, Tr } from '@/shared/ui/table';
import { activityEndDay, programmedCurve, type WorkProgram } from '../model/program';
import { floatText, formatDayRange, formatMoney, progressText } from '../model/program-format';

/** The whole program as tables: what the Gantt and the curve draw, readable without a pointer. */
export function ProgramTable({ program }: { program: WorkProgram }) {
  const { startsOn } = program.calendar;
  const steps = programmedCurve(program);
  const shares = steps.map((step, index) => step.cumulative - (steps[index - 1]?.cumulative ?? 0));
  return (
    <details className="border-t border-line px-4 py-3">
      <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
        Ver el programa como tabla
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
        <Table caption="Curva S programada: importe y avance de cada periodo">
          <thead>
            <tr>
              <Th>Periodo</Th>
              <Th className="text-right">Importe del periodo</Th>
              <Th className="text-right">Avance del periodo</Th>
              <Th className="text-right">Acumulado</Th>
            </tr>
          </thead>
          <tbody>
            {steps.map((step, index) => {
              return (
                <Tr key={step.period.label}>
                  <Td numeric>{step.period.label}</Td>
                  <Td numeric className="text-right">
                    {step.amount === null ? '—' : formatMoney(step.amount, true)}
                  </Td>
                  <Td numeric className="text-right">
                    {formatPercent(shares[index] ?? 0)}
                  </Td>
                  <Td numeric className="text-right">
                    {formatPercent(step.cumulative)}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      </div>
    </details>
  );
}
