import type { SchedulableItem } from '../fsrs/types';
import { gdriveAdapter } from './gdriveAdapter';
import { indexedDbAdapter } from './indexedDbAdapter';
import { mergeRecordsByTimestamp } from './mergeUtils';
import type {
  GoogleUserProfile,
  QuizRecord,
  StudyBackupPayload,
  SyncStatus,
  UserSettings,
} from './types';

export interface SyncSnapshot {
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  isSignedIn: boolean;
  hasRememberedSession: boolean;
  user: GoogleUserProfile | null;
}

export interface LocalDataProvider {
  getData: () => {
    items: SchedulableItem[];
    quizzes: QuizRecord[];
    settings: UserSettings;
  };
  applyMergedData: (items: SchedulableItem[], quizzes: QuizRecord[]) => Promise<void>;
}

const DEBOUNCE_MS = 3_000;
const PERIODIC_SYNC_MS = 180_000;

class SyncManager {
  private status: SyncStatus = navigator.onLine ? 'IDLE' : 'OFFLINE';
  private lastSyncedAt: string | null = null;
  private lastError: string | null = null;
  private user: GoogleUserProfile | null = gdriveAdapter.getRememberedUser();
  private driveFileId: string | null = null;
  private debounceTimer: number | null = null;
  private periodicTimer: number | null = null;
  private syncInFlight = false;
  private provider: LocalDataProvider | null = null;
  private listeners = new Set<(snapshot: SyncSnapshot) => void>();
  private unloadGuardAttached = false;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (this.status === 'OFFLINE') {
          this.setStatus('IDLE');
        }
      });
      window.addEventListener('offline', () => {
        this.setStatus('OFFLINE');
      });
    }
  }

  private readonly handleBeforeUnload = (e: BeforeUnloadEvent) => {
    if (this.status === 'DIRTY' || this.status === 'SYNCING') {
      e.preventDefault();
      e.returnValue = '';
    }
  };

  private updateUnloadGuard(): void {
    if (typeof window === 'undefined') return;
    const shouldGuard = this.status === 'DIRTY' || this.status === 'SYNCING';

    if (shouldGuard && !this.unloadGuardAttached) {
      window.addEventListener('beforeunload', this.handleBeforeUnload);
      this.unloadGuardAttached = true;
    } else if (!shouldGuard && this.unloadGuardAttached) {
      window.removeEventListener('beforeunload', this.handleBeforeUnload);
      this.unloadGuardAttached = false;
    }
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private setStatus(status: SyncStatus, error: string | null = null): void {
    this.status = status;
    this.lastError = error;
    this.updateUnloadGuard();
    this.emit();
  }

  getSnapshot(): SyncSnapshot {
    const remembered = this.user ?? gdriveAdapter.getRememberedUser();
    return {
      syncStatus: this.status,
      lastSyncedAt: this.lastSyncedAt,
      lastError: this.lastError,
      isSignedIn: Boolean(remembered && gdriveAdapter.hasValidToken()),
      hasRememberedSession: Boolean(remembered),
      user: remembered,
    };
  }

  subscribe(listener: (snapshot: SyncSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  async init(provider: LocalDataProvider): Promise<void> {
    this.provider = provider;
    const meta = await indexedDbAdapter.loadSyncMeta();
    this.lastSyncedAt = meta.lastSyncedAt ?? null;
    this.driveFileId = meta.driveFileId ?? null;

    const restored = gdriveAdapter.restorePersistedSession();
    if (restored?.user) {
      this.user = restored.user;
    }

    if (!navigator.onLine) {
      this.setStatus('OFFLINE');
      return;
    }

    if (gdriveAdapter.hasValidToken()) {
      this.startPeriodicSync();
      this.emit();
      await this.syncNow();
      return;
    }

    // If user was signed in before refresh but access token expired, try silent refresh once GIS loads
    if (this.user) {
      const clientId =
        provider.getData().settings.googleClientId?.trim() ||
        ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '').trim();

      if (clientId) {
        this.attemptSilentRefreshWhenReady(clientId, this.user.email);
      }
    }

    this.emit();
  }

  private attemptSilentRefreshWhenReady(clientId: string, emailHint?: string): void {
    let attempts = 0;
    const tryRefresh = () => {
      attempts += 1;
      if (gdriveAdapter.hasValidToken() || !this.user) return;
      if (gdriveAdapter.isGisAvailable()) {
        void gdriveAdapter
          .signIn(clientId, '', emailHint)
          .then(({ user }) => {
            if (user) this.user = user;
            this.startPeriodicSync();
            this.emit();
            void this.syncNow();
          })
          .catch(() => {
            // Silent refresh requires interactive re-consent; keep remembered user profile visible
            this.emit();
          });
        return;
      }
      if (attempts < 10) {
        window.setTimeout(tryRefresh, 500);
      }
    };
    window.setTimeout(tryRefresh, 300);
  }

  markDirty(): void {
    if (!navigator.onLine) {
      this.setStatus('OFFLINE');
      return;
    }

    if (!this.user || !gdriveAdapter.hasValidToken()) {
      this.setStatus('IDLE');
      return;
    }

    this.setStatus('DIRTY');

    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    this.debounceTimer = window.setTimeout(() => {
      void this.syncNow();
    }, DEBOUNCE_MS);
  }

  async connectGoogleDrive(clientId: string): Promise<void> {
    const { user } = await gdriveAdapter.signIn(clientId, 'select_account');
    this.user = user ?? { name: 'Google Drive', email: '' };
    this.startPeriodicSync();
    this.emit();
    await this.syncNow();
  }

  disconnectGoogleDrive(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.stopPeriodicSync();
    gdriveAdapter.signOut();
    this.user = null;
    this.setStatus(navigator.onLine ? 'IDLE' : 'OFFLINE');
  }

  private startPeriodicSync(): void {
    this.stopPeriodicSync();
    this.periodicTimer = window.setInterval(() => {
      if (this.status === 'DIRTY' || this.status === 'SYNC_ERROR') {
        void this.syncNow();
      }
    }, PERIODIC_SYNC_MS);
  }

  private stopPeriodicSync(): void {
    if (this.periodicTimer !== null) {
      window.clearInterval(this.periodicTimer);
      this.periodicTimer = null;
    }
  }

  async syncNow(): Promise<void> {
    if (!this.provider) return;
    if (!navigator.onLine) {
      this.setStatus('OFFLINE');
      return;
    }
    const token = gdriveAdapter.getAccessToken();
    if (!token) {
      return;
    }
    if (this.syncInFlight) return;

    const wasDirty = this.status === 'DIRTY' || this.status === 'SYNC_ERROR';
    this.syncInFlight = true;
    this.setStatus('SYNCING');

    try {
      const local = this.provider.getData();
      let fileId = this.driveFileId;

      if (!fileId) {
        fileId = await gdriveAdapter.findBackupFile(token);
      }

      let mergedItems = local.items;
      let mergedQuizzes = local.quizzes;
      let shouldUpload = !fileId || wasDirty;

      if (fileId) {
        const remote = await gdriveAdapter.downloadBackup(token, fileId);
        if (remote) {
          const itemMerge = mergeRecordsByTimestamp(local.items, remote.items ?? []);
          const quizMerge = mergeRecordsByTimestamp(local.quizzes, remote.quizzes ?? []);

          mergedItems = itemMerge.merged;
          mergedQuizzes = quizMerge.merged;

          if (itemMerge.localChanged || quizMerge.localChanged) {
            await this.provider.applyMergedData(mergedItems, mergedQuizzes);
          }
          shouldUpload = itemMerge.remoteChanged || quizMerge.remoteChanged || !remote.items;
        }
      }

      if (shouldUpload) {
        const payload: StudyBackupPayload = {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          items: mergedItems,
          quizzes: mergedQuizzes,
          settings: local.settings,
        };
        fileId = await gdriveAdapter.uploadBackup(token, payload, fileId);
      }

      const syncedAt = new Date().toISOString();
      this.driveFileId = fileId;
      this.lastSyncedAt = syncedAt;
      await indexedDbAdapter.saveSyncMeta({ lastSyncedAt: syncedAt, driveFileId: fileId ?? undefined });
      this.setStatus('SYNCED');
    } catch (err) {
      if (err instanceof Error && err.message.includes('401')) {
        // Token rejected by Drive API; require fresh token while keeping remembered user
        this.setStatus('SYNC_ERROR', 'Session expired — reconnect Google Drive');
      } else {
        const message = err instanceof Error ? err.message : 'Sync failed';
        this.setStatus('SYNC_ERROR', message);
      }
    } finally {
      this.syncInFlight = false;
    }
  }
}

export const syncManager = new SyncManager();
