import { z } from 'zod';
import type { SchedulableItem } from '@/core/fsrs/types';
import { moduleRegistry } from '@/core/registries/moduleRegistry';

/**
 * Blueprint for future schedulable modules (e.g., `vocab_card`).
 * Register this in app bootstrap without touching `src/core/`.
 */
export interface VocabCardPayload extends Record<string, unknown> {
  word: string;
  reading?: string;
  meaning: string;
  exampleSentence?: string;
}

export const VocabCardPayloadSchema = z.object({
  word: z.string().trim().min(1),
  reading: z.string().trim().optional(),
  meaning: z.string().trim().min(1),
  exampleSentence: z.string().trim().optional(),
});

export function registerVocabTemplateModule(): void {
  moduleRegistry.register<VocabCardPayload>({
    type: 'vocab_card',
    titleKey: 'module.vocabTemplate',
    descriptionKey: 'module.vocabTemplate',
    defaultPayload: () => ({
      word: '',
      meaning: '',
    }),
    validatePayload: (raw) => VocabCardPayloadSchema.parse(raw),
    getDisplayTitle: (item: SchedulableItem<VocabCardPayload>) => item.payload.word,
    getSearchableText: (item: SchedulableItem<VocabCardPayload>) =>
      [
        item.subject,
        item.tags.join(' '),
        item.payload.word,
        item.payload.reading ?? '',
        item.payload.meaning,
        item.payload.exampleSentence ?? '',
      ]
        .join(' ')
        .toLowerCase(),
  });
}
