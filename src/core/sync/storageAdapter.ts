import type { SchedulableItem } from '../fsrs/types';
import type { QuizRecord, StudyBackupPayload, SyncMeta, UserSettings } from './types';

export interface IStorageAdapter {
  loadAll(): Promise<{
    items: SchedulableItem[];
    quizzes: QuizRecord[];
    settings: UserSettings;
  }>;
  saveItems(items: SchedulableItem[]): Promise<void>;
  saveQuizzes(quizzes: QuizRecord[]): Promise<void>;
  saveSettings(settings: UserSettings): Promise<void>;
  saveAll(payload: StudyBackupPayload): Promise<void>;
  loadSyncMeta(): Promise<SyncMeta>;
  saveSyncMeta(meta: SyncMeta): Promise<void>;
}
