'use server';
import { readLinkedPlan as read } from '@/features/schedule';

export async function readLinkedPlan(file: File, start: string) {
  return read(file, start);
}
