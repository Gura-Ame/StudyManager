import { get, set } from 'idb-keyval';
import type { SchedulableItem } from '../fsrs/types';
import type { IStorageAdapter } from './storageAdapter';
import {
  DEFAULT_USER_SETTINGS,
  type QuizRecord,
  type StudyBackupPayload,
  type SyncMeta,
  type UserSettings,
} from './types';

const KEYS = {
  items: 'studymanager:items',
  quizzes: 'studymanager:quizzes',
  settings: 'studymanager:settings',
  syncMeta: 'studymanager:sync_meta',
} as const;

export class IndexedDbStorageAdapter implements IStorageAdapter {
  async loadAll(): Promise<{
    items: SchedulableItem[];
    quizzes: QuizRecord[];
    settings: UserSettings;
  }> {
    const [items, quizzes, settings] = await Promise.all([
      get<SchedulableItem[]>(KEYS.items),
      get<QuizRecord[]>(KEYS.quizzes),
      get<Partial<UserSettings>>(KEYS.settings),
    ]);

    return {
      items: Array.isArray(items) ? items : [],
      quizzes: Array.isArray(quizzes) ? quizzes : [],
      settings: {
        ...DEFAULT_USER_SETTINGS,
        ...(settings ?? {}),
        customTokens: settings?.customTokens ?? {},
        dashboardLayout:
          settings?.dashboardLayout && settings.dashboardLayout.length > 0
            ? settings.dashboardLayout
            : DEFAULT_USER_SETTINGS.dashboardLayout,
      },
    };
  }

  async saveItems(items: SchedulableItem[]): Promise<void> {
    await set(KEYS.items, items);
  }

  async saveQuizzes(quizzes: QuizRecord[]): Promise<void> {
    await set(KEYS.quizzes, quizzes);
  }

  async saveSettings(settings: UserSettings): Promise<void> {
    await set(KEYS.settings, settings);
  }

  async saveAll(payload: StudyBackupPayload): Promise<void> {
    await Promise.all([
      set(KEYS.items, payload.items),
      set(KEYS.quizzes, payload.quizzes),
      payload.settings
        ? set(KEYS.settings, { ...DEFAULT_USER_SETTINGS, ...payload.settings })
        : Promise.resolve(),
    ]);
  }

  async loadSyncMeta(): Promise<SyncMeta> {
    const meta = await get<SyncMeta>(KEYS.syncMeta);
    return meta ?? {};
  }

  async saveSyncMeta(meta: SyncMeta): Promise<void> {
    await set(KEYS.syncMeta, meta);
  }
}

export const indexedDbAdapter = new IndexedDbStorageAdapter();
