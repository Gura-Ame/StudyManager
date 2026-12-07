import { create } from 'zustand';
import { createInitialFSRSState, scheduleNext } from '@/core/fsrs/fsrsEngine';
import type { Rating, SchedulableItem } from '@/core/fsrs/types';
import { indexedDbAdapter } from '@/core/sync/indexedDbAdapter';
import { mergeRecordsByTimestamp } from '@/core/sync/mergeUtils';
import { syncManager, type SyncSnapshot } from '@/core/sync/syncManager';
import {
  DEFAULT_USER_SETTINGS,
  type QuizRecord,
  type StudyBackupPayload,
  type SupportedLanguage,
  type UserSettings,
} from '@/core/sync/types';
import i18n from '@/locales/i18n';
import type { AiImportPayload } from '@/modules/error-cards/schema';
import type { ParsedVocabCardInput, VocabPracticeMode } from '@/modules/vocab/schema';
import { buildSampleData } from './sampleData';

export type NavTab = 'dashboard' | 'errors' | 'handouts' | 'vocab' | 'import';

export interface ActiveFlashcardSession {
  cardIds: string[];
  originTab: NavTab;
}

export interface ActiveVocabSession {
  cardIds: string[];
  mode: VocabPracticeMode;
}

interface StudyStoreState {
  hydrated: boolean;
  items: SchedulableItem[];
  quizzes: QuizRecord[];
  settings: UserSettings;
  activeTab: NavTab;
  selectedSubject: string | 'ALL';
  activeFlashcardSession: ActiveFlashcardSession | null;
  activeVocabSession: ActiveVocabSession | null;
  quizModalOpen: boolean;
  settingsDrawerOpen: boolean;
  syncSnapshot: SyncSnapshot;

  hydrate: () => Promise<void>;
  setActiveTab: (tab: NavTab) => void;
  setSelectedSubject: (subject: string | 'ALL') => void;
  startFlashcardSession: (cardIds: string[], originTab?: NavTab) => void;
  endFlashcardSession: () => void;
  startVocabSession: (cardIds: string[], mode: VocabPracticeMode) => void;
  endVocabSession: () => void;
  setQuizModalOpen: (open: boolean) => void;
  setSettingsDrawerOpen: (open: boolean) => void;

  addItem: <TPayload extends Record<string, unknown>>(params: {
    moduleType: string;
    subject: string;
    tags: string[];
    payload: TPayload;
    id?: string;
  }) => Promise<SchedulableItem<TPayload>>;

  updateItem: <TPayload extends Record<string, unknown>>(
    id: string,
    patch: {
      subject?: string;
      tags?: string[];
      payload?: TPayload;
    }
  ) => Promise<void>;

  deleteItem: (id: string) => Promise<void>;
  reviewItem: (id: string, rating: Rating, examDate?: string) => Promise<void>;
  reviewVocabItem: (id: string, rating: Rating) => Promise<void>;
  importVocabDeck: (cards: ParsedVocabCardInput[]) => Promise<{ added: number; updated: number }>;

  addQuiz: (input: {
    title: string;
    subject: string;
    date: string;
    score: number;
    maxScore: number;
    linkedErrorCardIds?: string[];
  }) => Promise<QuizRecord>;

  deleteQuiz: (id: string) => Promise<void>;

  batchImportAiPayload: (payload: AiImportPayload) => Promise<{
    importedCardsCount: number;
    importedQuiz: QuizRecord | null;
  }>;

  importBackupPayload: (backup: StudyBackupPayload) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

let syncUnsubscribe: (() => void) | null = null;

export const useStudyStore = create<StudyStoreState>((set, get) => ({
  hydrated: false,
  items: [],
  quizzes: [],
  settings: DEFAULT_USER_SETTINGS,
  activeTab: 'dashboard',
  selectedSubject: 'ALL',
  activeFlashcardSession: null,
  activeVocabSession: null,
  quizModalOpen: false,
  settingsDrawerOpen: false,
  syncSnapshot: syncManager.getSnapshot(),

  hydrate: async () => {
    const loaded = await indexedDbAdapter.loadAll();

    // Respect stored language
    if (loaded.settings.language && i18n.language !== loaded.settings.language) {
      await i18n.changeLanguage(loaded.settings.language);
    }

    set({
      hydrated: true,
      items: loaded.items,
      quizzes: loaded.quizzes,
      settings: loaded.settings,
    });

    if (syncUnsubscribe) {
      syncUnsubscribe();
    }
    syncUnsubscribe = syncManager.subscribe((syncSnapshot) => {
      set({ syncSnapshot });
    });

    await syncManager.init({
      getData: () => {
        const s = get();
        return {
          items: s.items,
          quizzes: s.quizzes,
          settings: s.settings,
        };
      },
      applyMergedData: async (items, quizzes) => {
        await Promise.all([
          indexedDbAdapter.saveItems(items),
          indexedDbAdapter.saveQuizzes(quizzes),
        ]);
        set({ items, quizzes });
      },
    });
  },

  setActiveTab: (activeTab) => set({ activeTab }),
  setSelectedSubject: (selectedSubject) => set({ selectedSubject }),

  startFlashcardSession: (cardIds, originTab = 'errors') =>
    set({
      activeTab: 'errors',
      activeFlashcardSession: { cardIds, originTab },
    }),

  endFlashcardSession: () => {
    const current = get().activeFlashcardSession;
    set({
      activeFlashcardSession: null,
      activeTab: current?.originTab ?? 'errors',
    });
  },

  startVocabSession: (cardIds, mode) =>
    set({
      activeTab: 'vocab',
      activeVocabSession: { cardIds, mode },
    }),

  endVocabSession: () => set({ activeVocabSession: null }),

  setQuizModalOpen: (quizModalOpen) => set({ quizModalOpen }),
  setSettingsDrawerOpen: (settingsDrawerOpen) => set({ settingsDrawerOpen }),

  addItem: async ({ moduleType, subject, tags, payload, id }) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const newItem: SchedulableItem<typeof payload> = {
      id: id ?? makeId(moduleType),
      moduleType,
      subject: subject.trim(),
      tags: tags.map((t) => t.trim()).filter(Boolean),
      fsrs: createInitialFSRSState(now),
      payload,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextItems = [...get().items, newItem];
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
    return newItem;
  },

  updateItem: async (id, patch) => {
    const nowIso = new Date().toISOString();
    const nextItems = get().items.map((item) => {
      if (item.id !== id) return item;
      return {
        ...item,
        subject: patch.subject !== undefined ? patch.subject.trim() : item.subject,
        tags:
          patch.tags !== undefined
            ? patch.tags.map((t) => t.trim()).filter(Boolean)
            : item.tags,
        payload: patch.payload !== undefined ? patch.payload : item.payload,
        updatedAt: nowIso,
      };
    });
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
  },

  deleteItem: async (id) => {
    const nowIso = new Date().toISOString();
    const nextItems = get().items.map((item) =>
      item.id === id ? { ...item, deletedAt: nowIso, updatedAt: nowIso } : item
    );
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
  },

  reviewItem: async (id, rating, examDate) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const nextItems = get().items.map((item) => {
      if (item.id !== id) return item;
      const effectiveExamDate =
        examDate ??
        (typeof item.payload?.examDate === 'string' ? item.payload.examDate : undefined);
      return {
        ...item,
        fsrs: scheduleNext(item.fsrs, rating, effectiveExamDate, now),
        updatedAt: nowIso,
      };
    });
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
  },

  reviewVocabItem: async (id, rating) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const nextItems = get().items.map((item) => {
      if (item.id !== id) return item;
      return {
        ...item,
        fsrs: scheduleNext(item.fsrs, rating, undefined, now),
        payload: {
          ...item.payload,
          lastReviewedAt: nowIso,
        },
        updatedAt: nowIso,
      };
    });
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
  },

  importVocabDeck: async (cards) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const existingMap = new Map(get().items.map((item) => [item.id, item]));
    let added = 0;
    let updated = 0;

    for (const card of cards) {
      const prev = existingMap.get(card.id);
      if (prev && !prev.deletedAt) {
        existingMap.set(card.id, {
          ...prev,
          subject: card.subject,
          tags: card.tags,
          payload: {
            ...card.payload,
            lastReviewedAt:
              typeof prev.payload?.lastReviewedAt === 'string'
                ? prev.payload.lastReviewedAt
                : undefined,
          },
          updatedAt: nowIso,
        });
        updated += 1;
      } else {
        existingMap.set(card.id, {
          id: card.id,
          moduleType: 'vocab_card',
          subject: card.subject,
          tags: card.tags,
          fsrs: createInitialFSRSState(now),
          payload: card.payload,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        added += 1;
      }
    }

    const nextItems = Array.from(existingMap.values());
    set({ items: nextItems });
    await indexedDbAdapter.saveItems(nextItems);
    syncManager.markDirty();
    return { added, updated };
  },

  addQuiz: async (input) => {
    const nowIso = new Date().toISOString();
    const quiz: QuizRecord = {
      id: makeId('quiz'),
      title: input.title.trim(),
      subject: input.subject.trim(),
      date: input.date,
      score: input.score,
      maxScore: input.maxScore,
      linkedErrorCardIds: input.linkedErrorCardIds ?? [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextQuizzes = [quiz, ...get().quizzes];
    set({ quizzes: nextQuizzes });
    await indexedDbAdapter.saveQuizzes(nextQuizzes);
    syncManager.markDirty();
    return quiz;
  },

  deleteQuiz: async (id) => {
    const nowIso = new Date().toISOString();
    const nextQuizzes = get().quizzes.map((q) =>
      q.id === id ? { ...q, deletedAt: nowIso, updatedAt: nowIso } : q
    );
    set({ quizzes: nextQuizzes });
    await indexedDbAdapter.saveQuizzes(nextQuizzes);
    syncManager.markDirty();
  },

  batchImportAiPayload: async (parsed) => {
    const now = new Date();
    const nowIso = now.toISOString();

    const quizId = parsed.quiz ? makeId('quiz') : undefined;

    const newCards: SchedulableItem[] = parsed.error_cards.map((card) => ({
      id: makeId('error_card'),
      moduleType: 'error_card',
      subject: card.subject.trim(),
      tags: card.tags.map((t) => t.trim()).filter(Boolean),
      fsrs: createInitialFSRSState(now),
      payload: {
        questionMd: card.question_md,
        answerMd: card.answer_md,
        mistakeReason: card.mistake_reason,
        sourceQuizId: quizId,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    let importedQuiz: QuizRecord | null = null;
    if (parsed.quiz && quizId) {
      importedQuiz = {
        id: quizId,
        title: parsed.quiz.title.trim(),
        subject: parsed.quiz.subject.trim(),
        date: parsed.quiz.date,
        score: parsed.quiz.score,
        maxScore: parsed.quiz.max_score,
        linkedErrorCardIds: newCards.map((c) => c.id),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    }

    const nextItems = [...get().items, ...newCards];
    const nextQuizzes = importedQuiz ? [importedQuiz, ...get().quizzes] : get().quizzes;

    set({ items: nextItems, quizzes: nextQuizzes });
    await Promise.all([
      indexedDbAdapter.saveItems(nextItems),
      indexedDbAdapter.saveQuizzes(nextQuizzes),
    ]);
    syncManager.markDirty();

    return {
      importedCardsCount: newCards.length,
      importedQuiz,
    };
  },

  importBackupPayload: async (backup) => {
    const itemMerge = mergeRecordsByTimestamp(get().items, backup.items ?? []);
    const quizMerge = mergeRecordsByTimestamp(get().quizzes, backup.quizzes ?? []);

    const nextSettings = backup.settings
      ? {
          ...get().settings,
          ...backup.settings,
          customTokens: {
            ...get().settings.customTokens,
            ...(backup.settings.customTokens ?? {}),
          },
        }
      : get().settings;

    set({
      items: itemMerge.merged,
      quizzes: quizMerge.merged,
      settings: nextSettings,
    });

    await Promise.all([
      indexedDbAdapter.saveItems(itemMerge.merged),
      indexedDbAdapter.saveQuizzes(quizMerge.merged),
      indexedDbAdapter.saveSettings(nextSettings),
    ]);
    syncManager.markDirty();
  },

  updateSettings: async (patch) => {
    const nextSettings: UserSettings = {
      ...get().settings,
      ...patch,
      customTokens:
        patch.customTokens !== undefined ? patch.customTokens : get().settings.customTokens,
    };

    if (patch.language && patch.language !== i18n.language) {
      await i18n.changeLanguage(patch.language as SupportedLanguage);
    }

    set({ settings: nextSettings });
    await indexedDbAdapter.saveSettings(nextSettings);

    // Local UI preferences (language, theme, customTokens) persist locally without marking cloud sync DIRTY
    const hasSyncableChange =
      patch.dashboardLayout !== undefined || patch.googleClientId !== undefined;
    if (hasSyncableChange) {
      syncManager.markDirty();
    }
  },

  loadSampleData: async () => {
    const sample = buildSampleData();
    const itemMerge = mergeRecordsByTimestamp(get().items, sample.items);
    const quizMerge = mergeRecordsByTimestamp(get().quizzes, sample.quizzes);

    set({ items: itemMerge.merged, quizzes: quizMerge.merged });
    await Promise.all([
      indexedDbAdapter.saveItems(itemMerge.merged),
      indexedDbAdapter.saveQuizzes(quizMerge.merged),
    ]);
    syncManager.markDirty();
  },

  clearAllData: async () => {
    const nowIso = new Date().toISOString();
    const tombstonedItems = get().items.map((item) =>
      item.deletedAt ? item : { ...item, deletedAt: nowIso, updatedAt: nowIso }
    );
    const tombstonedQuizzes = get().quizzes.map((quiz) =>
      quiz.deletedAt ? quiz : { ...quiz, deletedAt: nowIso, updatedAt: nowIso }
    );

    set({
      items: tombstonedItems,
      quizzes: tombstonedQuizzes,
      selectedSubject: 'ALL',
      activeFlashcardSession: null,
      activeVocabSession: null,
    });

    await Promise.all([
      indexedDbAdapter.saveItems(tombstonedItems),
      indexedDbAdapter.saveQuizzes(tombstonedQuizzes),
    ]);
    syncManager.markDirty();
  },
}));
