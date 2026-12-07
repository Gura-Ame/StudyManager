import { z } from 'zod';
import type { QuizRecord } from '@/core/sync/types';

export const QuizInputSchema = z.object({
  title: z.string().trim().min(1),
  subject: z.string().trim().min(1),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  score: z.number().finite().min(0),
  maxScore: z.number().finite().positive(),
});

export interface ScoreBucket {
  label: string;
  count: number;
}

export function getQuizPercentage(quiz: Pick<QuizRecord, 'score' | 'maxScore'>): number {
  if (quiz.maxScore <= 0) return 0;
  return Math.round((quiz.score / quiz.maxScore) * 100);
}

export function computeQuizBuckets(quizzes: readonly QuizRecord[]): ScoreBucket[] {
  const buckets: ScoreBucket[] = [
    { label: '<60%', count: 0 },
    { label: '60-79%', count: 0 },
    { label: '80-89%', count: 0 },
    { label: '90-100%', count: 0 },
  ];

  for (const quiz of quizzes) {
    const pct = getQuizPercentage(quiz);
    if (pct < 60) buckets[0].count += 1;
    else if (pct < 80) buckets[1].count += 1;
    else if (pct < 90) buckets[2].count += 1;
    else buckets[3].count += 1;
  }

  return buckets;
}
