'use client';

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { StageRow } from '../lib/grain-gantt';
import { GrainStage, type GrainStageHandle } from './grain-stage';

const STEPS = ['Archivo', 'Lectura', 'Datos'] as const;

type StepState = 'done' | 'current' | 'next';

function stepState(index: number, current: number): StepState {
  if (index < current) return 'done';
  return index === current ? 'current' : 'next';
}

/** Turns of the grain a step throws as it is done: eight dots, one every 45°. */
const BURST = Array.from({ length: 8 }, (_, index) => index * 45);

/** The grain dots that join a step to the next. */
const LINK = Array.from({ length: 5 }, (_, index) => index);

function order(name: string, value: number | string): CSSProperties {
  return { [name]: value } as CSSProperties;
}

/** A step's mark: its number; once done, a check that draws itself in a burst of grain. */
function StepMark({ state, number }: { state: StepState; number: number }) {
  if (state !== 'done') return <span className="flow-step__mark numeric">{number}</span>;
  return (
    <span className="flow-step__mark">
      <svg viewBox="0 0 20 20" aria-hidden="true" className="flow-step__check">
        <path d="m6.25 10.25 2.5 2.5 5-5.25" pathLength={1} />
      </svg>
      <span aria-hidden="true" className="flow-step__burst">
        {BURST.map((turn) => (
          <i key={turn} style={order('--turn', `${turn}deg`)} />
        ))}
      </span>
    </span>
  );
}

/**
 * Lays the lens under the current step, and again whenever the steps reflow. It slides only once
 * it was first laid, so it does not fly in from the corner.
 */
function useLens(current: number) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const place = () => {
      const body = root.querySelector<HTMLElement>('[aria-current="step"] .flow-step__body');
      if (!body) return;
      root.style.setProperty('--lens-x', `${body.offsetLeft}px`);
      root.style.setProperty('--lens-y', `${body.offsetTop}px`);
      root.style.setProperty('--lens-w', `${body.offsetWidth}px`);
      root.style.setProperty('--lens-h', `${body.offsetHeight}px`);
    };
    place();
    const frame = requestAnimationFrame(() => root.setAttribute('data-ready', ''));
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(root);
    root.querySelectorAll('.flow-step__body').forEach((body) => observer?.observe(body));
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [current]);
  return box;
}

/**
 * Where the upload is: 1 file, 2 reading, 3 details (DEC-028). A lens slides under the step
 * reached, whose number pops in with a ring; a step done draws its check in a burst of grain and
 * lights the dots to the next one after another, in Glacial. While the file is read or the upload
 * saved (`working`), the grain runs on towards the next step and the current mark's ring turns.
 */
export function FlowSteps({ current, working = false }: { current: number; working?: boolean }) {
  const box = useLens(current);
  return (
    <div ref={box} className="flow-steps" data-working={working ? '' : undefined}>
      <span aria-hidden="true" className="flow-steps__lens" />
      <ol aria-label="Pasos" className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs">
        {STEPS.map((label, index) => {
          const state = stepState(index, current);
          return (
            <li
              key={label}
              aria-current={state === 'current' ? 'step' : undefined}
              data-step={state}
              className="flow-step"
            >
              <span className="flow-step__body">
                <StepMark state={state} number={index + 1} />
                {label}
              </span>
              {index < STEPS.length - 1 ? (
                <span aria-hidden="true" className="flow-step__link">
                  {LINK.map((dot) => (
                    <i key={dot} style={order('--dot', dot)} />
                  ))}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** A program the reader reads as it downloads, to copy one into (public/). */
const TEMPLATE = '/plantilla-programa-de-obra.xlsx';

/** The template, downloaded in a click; its arrow drops as the pointer comes over it. */
function TemplateLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <a href={TEMPLATE} download className={cn('template-link', className)}>
      <Icon name="download" size={12} className="template-link__icon" />
      {children}
    </a>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rise rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
    >
      {children}
    </p>
  );
}

type FileStepProps = {
  title: string;
  /** The file being read, while it is; then how many activities it had, while the bars settle. */
  status: string | null;
  error: string | null;
  stage: RefObject<GrainStageHandle | null>;
  settleTo: StageRow[] | null;
  onSettled: () => void;
  onFile: (file: File | undefined) => void;
  onPick: () => void;
  onCancel: (() => void) | null;
};

/**
 * Step 1: the file. The grain site fills the drop area and answers it: a file dragged over brings
 * a crane's hook down to it; dropped, the hook hoists it while it is read; read, the bars settle
 * into the program's. The template is a click away, and again beside a file that cannot be read.
 */
export function FileStep({
  title,
  status,
  error,
  stage,
  settleTo,
  onSettled,
  onFile,
  onPick,
  onCancel,
}: FileStepProps) {
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(true);
    const rect = box.current?.getBoundingClientRect();
    if (rect) stage.current?.gather(event.clientX - rect.left, event.clientY - rect.top);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    stage.current?.release();
    onFile(event.dataTransfer.files[0]);
  }

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={() => {
        setOver(false);
        stage.current?.release();
      }}
      onDrop={onDrop}
      className={cn(
        'mx-4 mb-4 overflow-hidden rounded-container border bg-raised/40 transition-colors duration-180',
        over ? 'border-focus' : 'border-line',
      )}
    >
      <div ref={box} className="h-(--stage-height)">
        <GrainStage ref={stage} settleTo={settleTo} onSettled={onSettled} className="h-full" />
      </div>
      <div className="flex flex-col gap-3 border-t border-line/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div aria-live="polite" className="min-w-0">
          <p className="text-sm font-semibold text-ink">
            {status ?? (over ? 'Suéltalo para leerlo' : title)}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Un Excel (.xlsx) de barras: una fila por actividad, con DURACIÓN y COSTO.{' '}
            <TemplateLink className="text-ink">Descarga la plantilla</TemplateLink>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button icon="upload" size="sm" onClick={onPick} disabled={status !== null}>
            Elegir archivo
          </Button>
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <div className="px-4 pb-4 sm:px-5">
          <Alert>
            {error} <TemplateLink>Descarga la plantilla</TemplateLink> y copia ahí tu programa.
          </Alert>
        </div>
      ) : null}
    </div>
  );
}
