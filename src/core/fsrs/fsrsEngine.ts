import {
  createEmptyCard,
  fsrs,
  Rating as TsFsrsRating,
  State as TsFsrsState,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type { FSRSCardPhase, FSRSState, IntervalPreview, Rating } from './types';

const MS_PER_DAY = 86_400_000;
const BASE_RETENTION = 0.9;
const MAX_EXAM_RETENTION = 0.95;
const EXAM_BOOST_WINDOW_DAYS = 14;

const PHASE_TO_TS: Record<FSRSCardPhase, TsFsrsState> = {
  New: TsFsrsState.New,
  Learning: TsFsrsState.Learning,
  Review: TsFsrsState.Review,
  Relearning: TsFsrsState.Relearning,
};

const TS_TO_PHASE: Record<TsFsrsState, FSRSCardPhase> = {
  [TsFsrsState.New]: 'New',
  [TsFsrsState.Learning]: 'Learning',
  [TsFsrsState.Review]: 'Review',
  [TsFsrsState.Relearning]: 'Relearning',
};

const RATING_TO_GRADE: Record<Rating, Grade> = {
  Again: TsFsrsRating.Again,
  Hard: TsFsrsRating.Hard,
  Good: TsFsrsRating.Good,
  Easy: TsFsrsRating.Easy,
};

const ALL_RATINGS: readonly Rating[] = ['Again', 'Hard', 'Good', 'Easy'];

function toTsCard(state: FSRSState): Card {
  return {
    due: new Date(state.due),
    stability: state.stability,
    difficulty: state.difficulty,
    elapsed_days: state.elapsedDays,
    scheduled_days: state.scheduledDays,
    learning_steps: state.learningSteps,
    reps: state.reps,
    lapses: state.lapses,
    state: PHASE_TO_TS[state.state],
    last_review: state.lastReview ? new Date(state.lastReview) : undefined,
  };
}

function fromTsCard(card: Card): FSRSState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: TS_TO_PHASE[card.state],
    lastReview: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Computes desired retention in [0.90, 0.95], ramping up linearly as `examDate`
 * enters the 14-day pre-exam window.
 */
export function computeRequestRetention(examDate?: string, now: Date = new Date()): number {
  if (!examDate) {
    return BASE_RETENTION;
  }
  const exam = new Date(examDate);
  if (Number.isNaN(exam.getTime())) {
    return BASE_RETENTION;
  }

  const daysUntilExam = Math.round(
    (startOfLocalDay(exam).getTime() - startOfLocalDay(now).getTime()) / MS_PER_DAY
  );

  if (daysUntilExam < 0 || daysUntilExam > EXAM_BOOST_WINDOW_DAYS) {
    return BASE_RETENTION;
  }

  const proximity = 1 - daysUntilExam / EXAM_BOOST_WINDOW_DAYS;
  const retention = BASE_RETENTION + (MAX_EXAM_RETENTION - BASE_RETENTION) * proximity;
  return Number(Math.min(MAX_EXAM_RETENTION, Math.max(BASE_RETENTION, retention)).toFixed(4));
}

function getScheduler(examDate?: string, now: Date = new Date()) {
  const request_retention = computeRequestRetention(examDate, now);
  return fsrs({ request_retention, enable_fuzz: false });
}

export function createInitialFSRSState(now: Date = new Date()): FSRSState {
  return fromTsCard(createEmptyCard(now));
}

export function scheduleNext(
  state: FSRSState,
  rating: Rating,
  examDate?: string,
  now: Date = new Date()
): FSRSState {
  const scheduler = getScheduler(examDate, now);
  const result = scheduler.next(toTsCard(state), now, RATING_TO_GRADE[rating]);
  return fromTsCard(result.card);
}

export function previewSchedule(
  state: FSRSState,
  examDate?: string,
  now: Date = new Date()
): Record<Rating, IntervalPreview> {
  const scheduler = getScheduler(examDate, now);
  const recordLog = scheduler.repeat(toTsCard(state), now);

  const previews = {} as Record<Rating, IntervalPreview>;
  for (const rating of ALL_RATINGS) {
    const grade = RATING_TO_GRADE[rating];
    const nextCard = recordLog[grade].card;
    const minutesDelta = Math.max(1, Math.round((nextCard.due.getTime() - now.getTime()) / 60_000));
    previews[rating] = {
      rating,
      nextDue: nextCard.due.toISOString(),
      scheduledDays: nextCard.scheduled_days,
      minutesDelta,
    };
  }
  return previews;
}

/**
 * Returns probability of recall in [0.0, 1.0]. Unreviewed cards return 0.
 */
export function getRetrievability(state: FSRSState, now: Date = new Date()): number {
  if (state.state === 'New' || !state.lastReview || state.stability <= 0) {
    return 0;
  }
  const scheduler = fsrs();
  const value = scheduler.get_retrievability(toTsCard(state), now, false);
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/**
 * Calendar-day delta between `dueIso` and `now`:
 * negative = overdue days, 0 = due today, positive = days remaining.
 */
export function getDaysDelta(dueIso: string, now: Date = new Date()): number {
  const due = new Date(dueIso);
  if (Number.isNaN(due.getTime())) {
    return 0;
  }
  const diffMs = startOfLocalDay(due).getTime() - startOfLocalDay(now).getTime();
  return Math.round(diffMs / MS_PER_DAY);
}

/**
 * Returns whole calendar days elapsed since last review (or creation date if never reviewed).
 */
export function getDaysSinceLastReview(
  state: FSRSState,
  fallbackCreatedAt: string,
  now: Date = new Date()
): number {
  const refIso = state.lastReview ?? fallbackCreatedAt;
  const ref = new Date(refIso);
  if (Number.isNaN(ref.getTime())) {
    return 0;
  }
  const diffMs = startOfLocalDay(now).getTime() - startOfLocalDay(ref).getTime();
  return Math.max(0, Math.round(diffMs / MS_PER_DAY));
}
