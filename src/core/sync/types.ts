import type { SchedulableItem } from '../fsrs/types';
import type { ThemePresetId } from '../registries/themeRegistry';

export type SupportedLanguage = 'zh-TW' | 'ja' | 'en';

export interface QuizRecord {
  id: string;
  title: string;
  subject: string;
  date: string;
  score: number;
  maxScore: number;
  linkedErrorCardIds: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface UserSettings {
  theme: ThemePresetId;
  customTokens: Record<string, string>;
  language: SupportedLanguage;
  dashboardLayout: string[];
  googleClientId?: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: 'academic-light',
  customTokens: {},
  language: 'zh-TW',
  dashboardLayout: ['high-forgetting-errors', 'stale-handouts', 'quiz-distribution'],
  googleClientId: '',
};

export interface StudyBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  items: SchedulableItem[];
  quizzes: QuizRecord[];
  settings?: Partial<UserSettings>;
}

export type SyncStatus = 'IDLE' | 'DIRTY' | 'SYNCING' | 'SYNCED' | 'SYNC_ERROR' | 'OFFLINE';

export interface GoogleUserProfile {
  name: string;
  email: string;
  picture?: string;
}

export interface SyncMeta {
  lastSyncedAt?: string;
  driveFileId?: string;
}
