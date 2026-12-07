import { z } from 'zod';
import type { SchedulableItem } from '@/core/fsrs/types';
import { moduleRegistry } from '@/core/registries/moduleRegistry';

export interface ErrorCardPayload extends Record<string, unknown> {
  questionMd: string;
  answerMd: string;
  mistakeReason: string;
  sourceQuizId?: string;
}

export const ErrorCardPayloadSchema = z.object({
  questionMd: z.string().trim().min(1),
  answerMd: z.string().trim().min(1),
  mistakeReason: z.string().trim().min(1),
  sourceQuizId: z.string().optional(),
});

export const AiQuizSchema = z.object({
  title: z.string().trim().min(1),
  subject: z.string().trim().min(1),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD'),
  score: z.number().finite().min(0),
  max_score: z.number().finite().positive(),
});

export const AiErrorCardSchema = z.object({
  subject: z.string().trim().min(1),
  tags: z.array(z.string().trim()).default([]),
  question_md: z.string().trim().min(1),
  answer_md: z.string().trim().min(1),
  mistake_reason: z.string().trim().min(1),
});

export const AiImportPayloadSchema = z.object({
  quiz: AiQuizSchema.optional(),
  error_cards: z.array(AiErrorCardSchema).min(1),
});

export type AiImportPayload = z.infer<typeof AiImportPayloadSchema>;

export interface JsonValidationIssue {
  path: string;
  message: string;
}

export type ParseAiJsonResult =
  | { ok: true; data: AiImportPayload }
  | { ok: false; issues: JsonValidationIssue[] };

/**
 * Strips markdown code fences and surrounding conversational text to isolate JSON.
 */
export function sanitizeAiJsonText(raw: string): string {
  let cleaned = raw.trim();

  // Remove ```json ... ``` or ``` ... ``` fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  // Extract outermost JSON object if conversational text remains around it
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

export function parseAndValidateAiJson(raw: string): ParseAiJsonResult {
  const sanitized = sanitizeAiJsonText(raw);
  if (!sanitized) {
    return {
      ok: false,
      issues: [{ path: 'root', message: 'Input is empty' }],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitized);
  } catch (err) {
    return {
      ok: false,
      issues: [
        {
          path: 'JSON',
          message: err instanceof Error ? err.message : 'Invalid JSON syntax',
        },
      ],
    };
  }

  const result = AiImportPayloadSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      issues: result.error.issues.map((issue) => ({
        path: issue.path.length > 0 ? issue.path.join('.') : 'root',
        message: issue.message,
      })),
    };
  }

  return { ok: true, data: result.data };
}

export function registerErrorCardModule(): void {
  moduleRegistry.register<ErrorCardPayload>({
    type: 'error_card',
    titleKey: 'module.errorCard',
    descriptionKey: 'error.title',
    defaultPayload: () => ({
      questionMd: '',
      answerMd: '',
      mistakeReason: '',
    }),
    validatePayload: (raw) => ErrorCardPayloadSchema.parse(raw),
    getDisplayTitle: (item: SchedulableItem<ErrorCardPayload>) =>
      item.payload.questionMd.split('\n')[0]?.slice(0, 80) ?? item.subject,
    getSearchableText: (item: SchedulableItem<ErrorCardPayload>) =>
      [
        item.subject,
        item.tags.join(' '),
        item.payload.questionMd,
        item.payload.answerMd,
        item.payload.mistakeReason,
      ]
        .join(' ')
        .toLowerCase(),
  });
}
