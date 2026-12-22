'use client';

import type { CSSProperties } from 'react';
import { useCountUp } from '@/shared/hooks/use-count-up';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { ImportPreview } from '../model/import-state';
import { formatMoney } from '../model/program-format';
import { ProgramGantt } from './program-gantt';

/** Where a part comes in as the step rises: the `rise` utility staggers by it. */
function rise(order: number): CSSProperties {
  return { '--rise': order } as CSSProperties;
}

type FigureProps = {
  value: number;
  format: (value: number) => string;
  label: string;
  /** What assistive tech reads, the figure and its label in one phrase. */
  spoken: string;
  order: number;
  critical?: boolean;
};

/** A figure of the reading that counts up as the step comes in; assistive tech reads it whole. */
function Figure({ value, format, label, spoken, order, critical = false }: FigureProps) {
  const shown = useCountUp(value);
  return (
    <li className="rise min-w-0" style={rise(order)}>
      <span className="sr-only">{spoken}</span>
      <span aria-hidden="true" className="flex flex-col">
        <span className="numeric flex items-center gap-1.5 font-display text-xl font-semibold leading-tight text-ink">
          {critical ? <span className="h-2 w-2 shrink-0 rounded-full bg-chart-critical" /> : null}
          {format(shown)}
        </span>
        <span className="text-xs text-muted">{label}</span>
      </span>
    </li>
  );
}

const whole = (value: number) => String(Math.round(value));

/** How big the program read is: activities, critical ones, when it ends and what it costs. */
function Figures({ preview }: { preview: ImportPreview }) {
  const { activities, critical, endDay, totalDays, periods, cost } = preview;
  return (
    <ul aria-label="Lo que se leyó" className="flex flex-wrap gap-x-8 gap-y-3">
      <Figure
        order={1}
        value={activities}
        format={whole}
        label="actividades"
        spoken={`${activities} actividades`}
      />
      <Figure
        order={2}
        value={critical}
        format={whole}
        label="en ruta crítica"
        spoken={`${critical} en ruta crítica`}
        critical
      />
      <Figure
        order={3}
        value={endDay}
        format={whole}
        label={`de ${totalDays} días · ${periods} periodos`}
        spoken={`Termina el día ${endDay} de ${totalDays}, en ${periods} periodos`}
      />
      {cost === null ? null : (
        <Figure
          order={4}
          value={cost}
          format={(value) => formatMoney(value, true)}
          label="costo total"
          spoken={`Costo total: ${formatMoney(cost, true)}`}
        />
      )}
    </ul>
  );
}

/** Whether the sheet's own period sums agree with what was read: one line, marked by its tone. */
function SumsCheck({ check }: { check: ImportPreview['check'] }) {
  if (check.periodSums === 'match') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-success">
        <Icon name="circle-check" size={14} play />
        Las sumas por periodo cuadran con la hoja
      </p>
    );
  }
  if (check.periodSums === 'mismatch') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-warning">
        <Icon name="alert-triangle" size={14} />
        Las sumas por periodo no cuadran: hasta {formatMoney(check.largestGap, true)} de diferencia
      </p>
    );
  }
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted">
      <Icon name="info" size={14} />
      La hoja no trae sumas por periodo para comprobar
    </p>
  );
}

function Swatch({ label, color }: { label: string; color: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-3 w-5 rounded-[4px] border border-line"
        style={{ background: color ?? 'transparent' }}
        aria-hidden="true"
      />
      {label}
      {color ? null : ' (color sin resolver)'}
    </span>
  );
}

function notesLabel(count: number): string {
  if (count === 0) return 'Cómo se leyeron las barras';
  return count === 1 ? '1 nota de la lectura' : `${count} notas de la lectura`;
}

/**
 * The colours read as execution and float, and the notes per cell, folded away: they are for
 * checking, not for every reading. A warning opens them.
 */
function ReadingNotes({ preview }: { preview: ImportPreview }) {
  const { warnings, colors } = preview;
  return (
    <details open={warnings.some((warning) => warning.level === 'warning')} className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-muted transition-colors duration-180 hover:text-ink [&::-webkit-details-marker]:hidden">
        {notesLabel(warnings.length)}
        <Icon
          name="chevron-down"
          size={14}
          className="transition-transform duration-180 group-open:rotate-180"
        />
      </summary>
      <div className="rise mt-2 max-w-[72ch] space-y-2 rounded-control border border-line bg-raised/60 p-3 text-xs">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
          <span>Así se leyeron las barras:</span>
          <Swatch label="Ejecución" color={colors.execution} />
          {colors.float || colors.execution ? (
            <Swatch label="Holgura" color={colors.float} />
          ) : null}
        </p>
        {warnings.length > 0 ? (
          <ul className="space-y-1">
            {warnings.map((warning) => (
              <li key={`${warning.code}-${warning.cell}`} className="flex gap-2">
                <Icon
                  name="info"
                  size={14}
                  className={warning.level === 'warning' ? 'text-warning' : 'text-muted'}
                />
                <span className={warning.level === 'warning' ? 'text-ink' : 'text-muted'}>
                  {warning.cell ? `${warning.cell}: ` : ''}
                  {warning.message}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </details>
  );
}

type ReadingStepProps = {
  preview: ImportPreview;
  today: string;
  onNext: () => void;
  onAnother: () => void;
  onCancel: (() => void) | null;
};

/**
 * Step 2: what was read, drawn as the Gantt it will be, to be checked before anything is saved.
 * The file, its figures counting up and the check of its sums rise in one after another, and the
 * Gantt grows its bars and traces its curve.
 */
export function ReadingStep({ preview, today, onNext, onAnother, onCancel }: ReadingStepProps) {
  return (
    <section aria-labelledby="lectura-title">
      <div className="flex flex-col gap-4 px-4 pb-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-3">
          <h3
            id="lectura-title"
            className="rise flex min-w-0 items-center gap-2 text-sm font-semibold text-ink"
          >
            <Icon name="table" size={16} className="shrink-0 text-muted" />
            <span className="sr-only">Lectura de</span>{' '}
            <span className="truncate">{preview.fileName}</span>{' '}
            <span className="shrink-0 font-sans text-xs font-normal text-muted">
              {preview.sheetName}
            </span>
          </h3>
          <Figures preview={preview} />
          <div className="rise space-y-1.5" style={rise(5)}>
            <SumsCheck check={preview.check} />
            <ReadingNotes preview={preview} />
          </div>
        </div>
        <div className="rise flex shrink-0 flex-wrap gap-2" style={rise(1)}>
          <Button size="sm" iconAfter="arrow-right" onClick={onNext}>
            Continuar
          </Button>
          <Button size="sm" variant="ghost" icon="upload" onClick={onAnother}>
            Otro archivo
          </Button>
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>
      <div className="overflow-x-auto border-t border-line">
        <div className="min-w-[67rem] px-4">
          <ProgramGantt program={preview.program} today={today} />
        </div>
      </div>
    </section>
  );
}
