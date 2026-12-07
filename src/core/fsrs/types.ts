export type Rating = 'Again' | 'Hard' | 'Good' | 'Easy';

export type FSRSCardPhase = 'New' | 'Learning' | 'Review' | 'Relearning';

export interface FSRSState {
  due: string;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: FSRSCardPhase;
  lastReview?: string;
}

export interface IntervalPreview {
  rating: Rating;
  nextDue: string;
  scheduledDays: number;
  minutesDelta: number;
}

export interface SchedulableBase {
  id: string;
  moduleType: string;
  subject: string;
  tags: string[];
  fsrs: FSRSState;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface SchedulableItem<TPayload = Record<string, unknown>> extends SchedulableBase {
  payload: TPayload;
}
