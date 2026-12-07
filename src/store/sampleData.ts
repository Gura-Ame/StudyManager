import { createInitialFSRSState, scheduleNext } from '@/core/fsrs/fsrsEngine';
import type { SchedulableItem } from '@/core/fsrs/types';
import type { QuizRecord } from '@/core/sync/types';
import type { ErrorCardPayload } from '@/modules/error-cards/schema';
import type { HandoutPayload } from '@/modules/handouts/schema';

export function buildSampleData(now: Date = new Date()): {
  items: SchedulableItem[];
  quizzes: QuizRecord[];
} {
  const iso = now.toISOString();
  const daysOffsetIso = (days: number) => {
    const d = new Date(now.getTime() + days * 86_400_000);
    return d.toISOString();
  };
  const dateOnlyOffset = (days: number) => {
    const d = new Date(now.getTime() + days * 86_400_000);
    return d.toISOString().slice(0, 10);
  };

  // Create realistic FSRS states for sample cards
  const baseNew = createInitialFSRSState(new Date(now.getTime() - 10 * 86_400_000));
  const reviewedWeak = scheduleNext(
    scheduleNext(baseNew, 'Good', undefined, new Date(now.getTime() - 9 * 86_400_000)),
    'Again',
    undefined,
    new Date(now.getTime() - 5 * 86_400_000)
  );
  reviewedWeak.due = daysOffsetIso(-2);

  const reviewedDueToday = scheduleNext(
    baseNew,
    'Hard',
    undefined,
    new Date(now.getTime() - 3 * 86_400_000)
  );
  reviewedDueToday.due = iso;

  const reviewedStrong = scheduleNext(
    baseNew,
    'Easy',
    undefined,
    new Date(now.getTime() - 1 * 86_400_000)
  );

  const err1: SchedulableItem<ErrorCardPayload> = {
    id: 'sample-err-1',
    moduleType: 'error_card',
    subject: 'Calculus',
    tags: ['integration', 'midterm-1'],
    fsrs: reviewedWeak,
    payload: {
      questionMd: 'Evaluate the indefinite integral:\n\n$$\\int x e^{2x} \\, dx$$',
      answerMd:
        'Using integration by parts with $u = x$ and $dv = e^{2x}dx$:\n\n$$\\int x e^{2x} \\, dx = \\frac{1}{2} x e^{2x} - \\frac{1}{4} e^{2x} + C$$',
      mistakeReason: 'Forgot the extra factor of $\\frac{1}{2}$ when integrating $e^{2x}$ the second time.',
      sourceQuizId: 'sample-quiz-1',
    },
    createdAt: daysOffsetIso(-10),
    updatedAt: iso,
  };

  const err2: SchedulableItem<ErrorCardPayload> = {
    id: 'sample-err-2',
    moduleType: 'error_card',
    subject: 'Organic Chemistry',
    tags: ['SN2', 'stereochemistry'],
    fsrs: reviewedDueToday,
    payload: {
      questionMd:
        'Predict the stereochemical outcome when $(R)$-2-bromobutane reacts with $\\text{NaCN}$ in $\\text{DMSO}$.',
      answerMd:
        'Polar aprotic solvent ($\text{DMSO}$) favors an **$\\text{S}_\\text{N}2$** mechanism with **Walden inversion**, yielding $(S)$-2-methylbutanenitrile.',
      mistakeReason: 'Confused polar aprotic DMSO with protic solvent and predicted racemization ($\\text{S}_\\text{N}1$).',
      sourceQuizId: 'sample-quiz-2',
    },
    createdAt: daysOffsetIso(-6),
    updatedAt: iso,
  };

  const err3: SchedulableItem<ErrorCardPayload> = {
    id: 'sample-err-3',
    moduleType: 'error_card',
    subject: 'Linear Algebra',
    tags: ['eigenvalues', 'diagonalization'],
    fsrs: reviewedStrong,
    payload: {
      questionMd:
        'If $A$ is a $3 \\times 3$ matrix with eigenvalues $\\lambda = 1, 2, 2$, is $A$ guaranteed to be diagonalizable?',
      answerMd:
        '**No.** Repeated eigenvalue $\\lambda = 2$ has algebraic multiplicity 2, so $A$ is diagonalizable iff its geometric multiplicity $\\dim(\\ker(A - 2I)) = 2$.',
      mistakeReason: 'Assumed all matrices with real eigenvalues are diagonalizable without checking eigenspace dimension.',
    },
    createdAt: daysOffsetIso(-4),
    updatedAt: iso,
  };

  const handoutOverdue: SchedulableItem<HandoutPayload> = {
    id: 'sample-handout-1',
    moduleType: 'handout_reminder',
    subject: 'Calculus',
    tags: ['lecture-5', 'series'],
    fsrs: {
      ...createInitialFSRSState(new Date(now.getTime() - 12 * 86_400_000)),
      due: daysOffsetIso(-3),
      lastReview: daysOffsetIso(-12),
      reps: 1,
      stability: 3,
      difficulty: 5,
      state: 'Review',
    },
    payload: {
      handoutTitle: 'Ch.5 Taylor Series & Convergence Tests',
      pageRange: 'p.42–48',
      note: 'Focus on Ratio Test vs. Alternating Series Remainder bound.',
      examDate: dateOnlyOffset(8),
    },
    createdAt: daysOffsetIso(-12),
    updatedAt: iso,
  };

  const handoutToday: SchedulableItem<HandoutPayload> = {
    id: 'sample-handout-2',
    moduleType: 'handout_reminder',
    subject: 'Organic Chemistry',
    tags: ['ch-7', 'elimination'],
    fsrs: {
      ...createInitialFSRSState(new Date(now.getTime() - 4 * 86_400_000)),
      due: iso,
      lastReview: daysOffsetIso(-4),
      reps: 1,
      stability: 4,
      difficulty: 4.5,
      state: 'Review',
    },
    payload: {
      handoutTitle: 'E1 vs E2 Zaitsev & Hofmann Selectivity',
      pageRange: 'p.105–112',
      note: 'Review bulky base ($t\\text{-BuOK}$) anti-periplanar geometry.',
    },
    createdAt: daysOffsetIso(-4),
    updatedAt: iso,
  };

  const handoutUpcoming: SchedulableItem<HandoutPayload> = {
    id: 'sample-handout-3',
    moduleType: 'handout_reminder',
    subject: 'Linear Algebra',
    tags: ['ch-4', 'orthogonality'],
    fsrs: {
      ...createInitialFSRSState(new Date(now.getTime() - 2 * 86_400_000)),
      due: daysOffsetIso(4),
      lastReview: daysOffsetIso(-2),
      reps: 1,
      stability: 6,
      difficulty: 4,
      state: 'Review',
    },
    payload: {
      handoutTitle: 'Gram-Schmidt Process & QR Factorization',
      pageRange: 'p.76–83',
    },
    createdAt: daysOffsetIso(-2),
    updatedAt: iso,
  };

  const quizzes: QuizRecord[] = [
    {
      id: 'sample-quiz-1',
      title: 'Integration Techniques Quiz #1',
      subject: 'Calculus',
      date: dateOnlyOffset(-10),
      score: 74,
      maxScore: 100,
      linkedErrorCardIds: ['sample-err-1'],
      createdAt: daysOffsetIso(-10),
      updatedAt: iso,
    },
    {
      id: 'sample-quiz-2',
      title: 'Substitution Mechanisms Quiz',
      subject: 'Organic Chemistry',
      date: dateOnlyOffset(-6),
      score: 86,
      maxScore: 100,
      linkedErrorCardIds: ['sample-err-2'],
      createdAt: daysOffsetIso(-6),
      updatedAt: iso,
    },
    {
      id: 'sample-quiz-3',
      title: 'Eigenvalues & Diagonalization',
      subject: 'Linear Algebra',
      date: dateOnlyOffset(-3),
      score: 94,
      maxScore: 100,
      linkedErrorCardIds: ['sample-err-3'],
      createdAt: daysOffsetIso(-3),
      updatedAt: iso,
    },
    {
      id: 'sample-quiz-4',
      title: 'Limits & Continuity Pop Quiz',
      subject: 'Calculus',
      date: dateOnlyOffset(-18),
      score: 58,
      maxScore: 100,
      linkedErrorCardIds: [],
      createdAt: daysOffsetIso(-18),
      updatedAt: iso,
    },
  ];

  return {
    items: [err1, err2, err3, handoutOverdue, handoutToday, handoutUpcoming],
    quizzes,
  };
}
