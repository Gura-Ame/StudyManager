import type { GoogleUserProfile, StudyBackupPayload } from './types';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILE_NAME = 'study_backup.json';
const SESSION_COOKIE_NAME = 'studymanager_auth';
const SESSION_STORAGE_KEY = 'studymanager:auth_session';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

interface PersistedAuthSession {
  accessToken: string;
  expiresAt: number;
  user: GoogleUserProfile | null;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (resp: GisTokenResponse) => void;
            error_callback?: (err: { type: string; message?: string }) => void;
          }) => GisTokenClient;
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; path=/; max-age=0; SameSite=Lax`;
}

export class GDriveAdapter {
  private accessToken: string | null = null;
  private expiresAt = 0;
  private rememberedUser: GoogleUserProfile | null = null;

  constructor() {
    this.restorePersistedSession();
  }

  private persistSession(): void {
    const payload: PersistedAuthSession = {
      accessToken: this.accessToken ?? '',
      expiresAt: this.expiresAt,
      user: this.rememberedUser,
    };
    const serialized = JSON.stringify(payload);
    writeCookie(SESSION_COOKIE_NAME, serialized, COOKIE_MAX_AGE_SECONDS);
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }

  private clearPersistedSession(): void {
    deleteCookie(SESSION_COOKIE_NAME);
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  restorePersistedSession(): PersistedAuthSession | null {
    if (typeof window === 'undefined') return null;
    try {
      const rawCookie = readCookie(SESSION_COOKIE_NAME);
      const rawStorage = window.localStorage.getItem(SESSION_STORAGE_KEY);
      const raw = rawCookie ?? rawStorage;
      if (!raw) return null;

      const parsed = JSON.parse(raw) as Partial<PersistedAuthSession>;
      if (!parsed || typeof parsed.expiresAt !== 'number') return null;

      this.rememberedUser = parsed.user ?? null;
      if (parsed.accessToken && Date.now() < parsed.expiresAt - 60_000) {
        this.accessToken = parsed.accessToken;
        this.expiresAt = parsed.expiresAt;
      } else {
        this.accessToken = null;
        this.expiresAt = parsed.expiresAt;
      }

      return {
        accessToken: this.accessToken ?? '',
        expiresAt: this.expiresAt,
        user: this.rememberedUser,
      };
    } catch {
      return null;
    }
  }

  getRememberedUser(): GoogleUserProfile | null {
    return this.rememberedUser;
  }

  isGisAvailable(): boolean {
    return Boolean(window.google?.accounts?.oauth2?.initTokenClient);
  }

  hasValidToken(): boolean {
    return Boolean(this.accessToken && Date.now() < this.expiresAt - 60_000);
  }

  getAccessToken(): string | null {
    return this.hasValidToken() ? this.accessToken : null;
  }

  async signIn(
    clientId: string,
    prompt: '' | 'consent' | 'select_account' = 'select_account',
    loginHint?: string
  ): Promise<{ accessToken: string; user: GoogleUserProfile | null }> {
    if (!clientId.trim()) {
      throw new Error('Missing Google OAuth Client ID');
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      throw new Error('Google Identity Services script is not loaded');
    }

    const hint = loginHint || this.rememberedUser?.email || undefined;

    const token = await new Promise<string>((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: DRIVE_SCOPE,
        hint,
        callback: (resp) => {
          if (resp.error || !resp.access_token) {
            reject(new Error(resp.error_description || resp.error || 'OAuth failed'));
            return;
          }
          const ttlMs = (resp.expires_in ?? 3600) * 1000;
          this.accessToken = resp.access_token;
          this.expiresAt = Date.now() + ttlMs;
          resolve(resp.access_token);
        },
        error_callback: (err) => {
          reject(new Error(err.message || err.type || 'OAuth popup closed'));
        },
      });
      client.requestAccessToken({ prompt, hint });
    });

    const fetchedUser = await this.fetchDriveUser(token);
    if (fetchedUser) {
      this.rememberedUser = fetchedUser;
    }
    this.persistSession();

    return { accessToken: token, user: this.rememberedUser };
  }

  signOut(): void {
    const token = this.accessToken;
    this.accessToken = null;
    this.expiresAt = 0;
    this.rememberedUser = null;
    this.clearPersistedSession();
    if (token && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(token);
    }
  }

  private async fetchDriveUser(token: string): Promise<GoogleUserProfile | null> {
    try {
      const res = await fetch(
        'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        user?: { displayName?: string; emailAddress?: string; photoLink?: string };
      };
      if (!data.user) return null;
      return {
        name: data.user.displayName || data.user.emailAddress || 'Google User',
        email: data.user.emailAddress || '',
        picture: data.user.photoLink,
      };
    } catch {
      return null;
    }
  }

  async findBackupFile(token: string): Promise<string | null> {
    const query = encodeURIComponent(`name='${BACKUP_FILE_NAME}' and trashed=false`);
    const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)&pageSize=1`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Drive list failed (${res.status})`);
    }
    const data = (await res.json()) as { files?: Array<{ id: string }> };
    return data.files?.[0]?.id ?? null;
  }

  async downloadBackup(token: string, fileId: string): Promise<StudyBackupPayload | null> {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error(`Drive download failed (${res.status})`);
    }
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as StudyBackupPayload;
  }

  async uploadBackup(
    token: string,
    payload: StudyBackupPayload,
    existingFileId?: string | null
  ): Promise<string> {
    const metadata = existingFileId
      ? { name: BACKUP_FILE_NAME }
      : { name: BACKUP_FILE_NAME, parents: ['appDataFolder'] };

    const boundary = `studymanager_${Date.now()}`;
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(payload)}\r\n` +
      `--${boundary}--`;

    const endpoint = existingFileId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id`;

    const res = await fetch(endpoint, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    });

    if (!res.ok) {
      throw new Error(`Drive upload failed (${res.status})`);
    }

    const data = (await res.json()) as { id: string };
    return data.id;
  }
}

export const gdriveAdapter = new GDriveAdapter();
