'use client';

import { useEffect, useMemo, useState } from 'react';
import { cleanModel, deviceLabel } from '../model/device';
import type { DeviceFix } from '../model/issue';

/**
 * What the device stamps on each record (DEC-033): where it is, live, while the form is open;
 * what it is (`iPhone · Safari`, with the phone's model where the browser gives it); and the hour.
 */

export type FixState =
  { kind: 'asking' } | { kind: 'fixed'; fix: DeviceFix } | { kind: 'off'; reason: string };

const ASKING: FixState = { kind: 'asking' };

/** Whether the browser can give the place at all; why not, if it cannot. */
function startingFix(): FixState {
  if (typeof window === 'undefined') return ASKING;
  if (!window.isSecureContext) {
    return { kind: 'off', reason: 'Sin ubicación: el navegador solo la da en conexiones seguras.' };
  }
  if (!('geolocation' in navigator)) {
    return { kind: 'off', reason: 'Sin ubicación: este navegador no la da.' };
  }
  return ASKING;
}

/** The last place any form of the page got, and when: a one-click change stamps it if recent. */
let lastFix: { fix: DeviceFix; at: number } | null = null;

/** The place the page last got, if it is at most two minutes old. */
export function recentFix(now = Date.now()): DeviceFix | null {
  return lastFix && now - lastFix.at <= 120_000 ? lastFix.fix : null;
}

/**
 * The device's place, kept up to date while the form that records it is open; the browser asks
 * for it the first time. With `watch` off it only says whether it could.
 */
export function useDeviceFix(watch = true): FixState {
  const [state, setState] = useState<FixState>(startingFix);
  const watching = watch && (state.kind === 'asking' || state.kind === 'fixed');
  useEffect(() => {
    if (!watching) return;
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const fix = {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        };
        lastFix = { fix, at: Date.now() };
        setState({ kind: 'fixed', fix });
      },
      (error) =>
        setState({
          kind: 'off',
          reason:
            error.code === error.PERMISSION_DENIED
              ? 'Sin ubicación: se negó el permiso en el navegador.'
              : 'Sin ubicación: el dispositivo no la encontró.',
        }),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 25_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [watching]);
  return state;
}

type StampParts = { idName: string; id: string; fix: DeviceFix | null; model: string | null };

/** Stamps a record's form data: its id, the device's clock now, where it is and what it is. */
export function addStamp(data: FormData, { idName, id, fix, model }: StampParts): void {
  data.set(idName, id);
  data.set('capturedAt', new Date().toISOString());
  if (fix) {
    data.set('latitude', String(fix.latitude));
    data.set('longitude', String(fix.longitude));
    data.set('accuracy', String(fix.accuracy));
  }
  if (model) data.set('model', model);
}

type UserAgentData = { getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string }> };

/** The device as people say it, and the phone's model when the browser gives it. */
export function useDevice(): { label: string; model: string | null } {
  const [model, setModel] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const data = (navigator as Navigator & { userAgentData?: UserAgentData }).userAgentData;
    data
      ?.getHighEntropyValues?.(['model'])
      .then((values) => {
        if (live) setModel(cleanModel(values.model));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return useMemo(
    () => ({
      label: deviceLabel(typeof navigator === 'undefined' ? null : navigator.userAgent, model),
      model,
    }),
    [model],
  );
}

/** The time now, ticking every quarter of a minute. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(tick);
  }, []);
  return now;
}
