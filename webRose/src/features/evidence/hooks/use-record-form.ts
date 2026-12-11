'use client';

import { useActionState, useState } from 'react';
import { newRecordId } from '../lib/device-record';
import { idleIssueForm, type IssueFormState, type ReportAction } from '../model/issue';
import { addStamp, recentFix, useDevice, useDeviceFix } from './use-device-stamp';
import { appendPhotos, type PhotoPick } from './use-photo-picks';

/** What was saved: the incidencia, and the record this form added to it. */
export type Saved = Extract<IssueFormState, { status: 'saved' }> & { record: string };

type RecordFormOptions = {
  action: ReportAction;
  /** The field the record's id goes in: `id` for a report, `eventId` for a change. */
  idName: 'id' | 'eventId';
  photos?: readonly PhotoPick[];
  /** Whether it follows the device's place while open; a one-click change takes the last one. */
  live?: boolean;
  onSaved: (saved: Saved) => void;
};

/**
 * A form that adds a record to the evidence. The record's id is made on the device, once per
 * form, so sending it again stores it once; what it sends carries the photos picked and the
 * device's stamp: its clock, where it is and its model. `onSaved` hears of the record from inside
 * the action, before the page's refresh can take the form away.
 */
export function useRecordForm({
  action,
  idName,
  photos = [],
  live = true,
  onSaved,
}: RecordFormOptions) {
  const [id] = useState(newRecordId);
  const fix = useDeviceFix(live);
  const device = useDevice();
  const [state, submit, pending] = useActionState(
    async (previous: IssueFormState, data: FormData) => {
      appendPhotos(data, photos);
      const where = fix.kind === 'fixed' ? fix.fix : recentFix();
      addStamp(data, { idName, id, fix: where, model: device.model });
      const result = await action(previous, data);
      if (result.status === 'saved') onSaved({ ...result, record: id });
      return result;
    },
    idleIssueForm,
  );
  return { state, submit, pending, fix, device: device.label };
}
