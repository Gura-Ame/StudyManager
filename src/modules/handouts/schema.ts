import { z } from 'zod';
import type { SchedulableItem } from '@/core/fsrs/types';
import { moduleRegistry } from '@/core/registries/moduleRegistry';

export interface HandoutPayload extends Record<string, unknown> {
  handoutTitle: string;
  pageRange: string;
  note?: string;
  examDate?: string;
}

export const HandoutPayloadSchema = z.object({
  handoutTitle: z.string().trim().min(1),
  pageRange: z.string().trim().min(1),
  note: z.string().trim().optional(),
  examDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
});

export function registerHandoutModule(): void {
  moduleRegistry.register<HandoutPayload>({
    type: 'handout_reminder',
    titleKey: 'module.handoutReminder',
    descriptionKey: 'handout.title',
    defaultPayload: () => ({
      handoutTitle: '',
      pageRange: '',
      note: '',
      examDate: '',
    }),
    validatePayload: (raw) => HandoutPayloadSchema.parse(raw),
    getDisplayTitle: (item: SchedulableItem<HandoutPayload>) =>
      `${item.payload.handoutTitle} (${item.payload.pageRange})`,
    getSearchableText: (item: SchedulableItem<HandoutPayload>) =>
      [
        item.subject,
        item.tags.join(' '),
        item.payload.handoutTitle,
        item.payload.pageRange,
        item.payload.note ?? '',
      ]
        .join(' ')
        .toLowerCase(),
  });
}
