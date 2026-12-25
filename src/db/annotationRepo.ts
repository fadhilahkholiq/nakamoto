import { db } from './susunanDb';
import type { Annotation, HighlightColor } from '../types/storage';

export async function getAnnotationsByBook(ocaid: string): Promise<Annotation[]> {
  const items = await db.annotations.where('ocaid').equals(ocaid).toArray();
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getAllAnnotations(): Promise<Annotation[]> {
  return db.annotations.orderBy('createdAt').reverse().toArray();
}

export async function addAnnotation(
  input: Omit<Annotation, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Annotation> {
  const now = Date.now();
  const record: Omit<Annotation, 'id'> = {
    ...input,
    createdAt: now,
    updatedAt: now,
  };
  const id = await db.annotations.add(record);
  return { ...record, id };
}

export async function updateAnnotation(
  id: number,
  patch: Partial<Pick<Annotation, 'note' | 'color'>>,
): Promise<void> {
  const updateFields: { note?: string; color?: HighlightColor; updatedAt: number } = {
    updatedAt: Date.now(),
  };
  if (patch.note !== undefined) {
    updateFields.note = patch.note;
  }
  if (patch.color !== undefined) {
    updateFields.color = patch.color;
  }
  await db.annotations.update(id, updateFields);
}

export async function deleteAnnotation(id: number): Promise<void> {
  await db.annotations.delete(id);
}

export async function deleteAnnotationsByBook(ocaid: string): Promise<number> {
  return db.annotations.where('ocaid').equals(ocaid).delete();
}
