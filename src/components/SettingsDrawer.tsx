import { Cloud, Download, Upload, Sparkles, RotateCcw, Trash2 } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  EDITABLE_THEME_TOKENS,
  themeRegistry,
  type ThemePresetId,
} from '@/core/registries/themeRegistry';
import { syncManager } from '@/core/sync/syncManager';
import type { StudyBackupPayload } from '@/core/sync/types';
import { useStudyStore } from '@/store/useStudyStore';
import { useAccessibleDialog } from './useAccessibleDialog';
import { Button, Input } from './ui';

export function SettingsDrawer() {
  const { t } = useTranslation();
  const open = useStudyStore((s) => s.settingsDrawerOpen);
  const setOpen = useStudyStore((s) => s.setSettingsDrawerOpen);
  const settings = useStudyStore((s) => s.settings);
  const updateSettings = useStudyStore((s) => s.updateSettings);
  const items = useStudyStore((s) => s.items);
  const quizzes = useStudyStore((s) => s.quizzes);
  const importBackupPayload = useStudyStore((s) => s.importBackupPayload);
  const loadSampleData = useStudyStore((s) => s.loadSampleData);
  const clearAllData = useStudyStore((s) => s.clearAllData);
  const syncSnapshot = useStudyStore((s) => s.syncSnapshot);

  const titleId = useId();
  const clientIdInputId = useId();
  const drawerRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useAccessibleDialog(open, drawerRef, () => setOpen(false));

  if (!open) return null;

  const envClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
  const effectiveClientId = settings.googleClientId?.trim() || envClientId.trim();

  const handleConnectDrive = async () => {
    setDriveError(null);
    setConnecting(true);
    try {
      await syncManager.connectGoogleDrive(effectiveClientId);
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Google Drive connection failed');
    } finally {
      setConnecting(false);
    }
  };

  const handleExportJson = () => {
    const payload: StudyBackupPayload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      items,
      quizzes,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studymanager-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (file: File) => {
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as StudyBackupPayload;
      if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.quizzes)) {
        setStatusMsg(t('settings.importBackupError'));
        return;
      }
      await importBackupPayload(parsed);
      setStatusMsg(t('settings.importBackupSuccess'));
    } catch {
      setStatusMsg(t('settings.importBackupError'));
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm(t('settings.confirmClearAll'))) return;
    await clearAllData();
    setStatusMsg(t('settings.dataCleared'));
  };

  const presets = themeRegistry.getAll();

  return (
    <div
      className="fixed inset-0 z-[var(--z-drawer)] flex justify-end bg-[var(--overlay-backdrop)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <aside
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md h-full overflow-y-auto bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-[var(--shadow-lg)] p-5 flex flex-col gap-6"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
          <h2 id={titleId} className="text-lg font-semibold text-[var(--text-primary)]">
            {t('settings.title')}
          </h2>
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            {t('app.close')}
          </Button>
        </div>

        {/* Cloud Sync */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {t('settings.cloudSync')}
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">{t('sync.driveDesc')}</p>

          {!envClientId && (
            <div className="space-y-1">
              <label
                htmlFor={clientIdInputId}
                className="text-xs font-medium text-[var(--text-secondary)]"
              >
                {t('sync.clientIdLabel')}
              </label>
              <Input
                id={clientIdInputId}
                value={settings.googleClientId ?? ''}
                onChange={(e) => void updateSettings({ googleClientId: e.target.value })}
                placeholder={t('sync.clientIdPlaceholder')}
              />
            </div>
          )}

          {syncSnapshot.hasRememberedSession ? (
            <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5">
              <div className="flex items-center gap-2.5">
                {syncSnapshot.user?.picture && (
                  <img
                    src={syncSnapshot.user.picture}
                    alt={syncSnapshot.user.name}
                    className="h-8 w-8 rounded-full object-cover"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    {syncSnapshot.user?.name}
                  </div>
                  {syncSnapshot.user?.email && (
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {syncSnapshot.user.email}
                    </div>
                  )}
                </div>
              </div>

              {syncSnapshot.lastSyncedAt && (
                <div className="text-xs text-[var(--text-secondary)]">
                  {t('sync.lastSynced')}: {new Date(syncSnapshot.lastSyncedAt).toLocaleString()}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {syncSnapshot.isSignedIn ? (
                  <Button size="sm" variant="primary" onClick={() => void syncManager.syncNow()}>
                    {t('sync.syncNow')}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={connecting || !effectiveClientId}
                    onClick={() => void handleConnectDrive()}
                  >
                    {t('sync.reconnectDrive')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => syncManager.disconnectGoogleDrive()}
                >
                  {t('sync.disconnectDrive')}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="primary"
              size="md"
              className="w-full"
              disabled={connecting || !effectiveClientId}
              onClick={() => void handleConnectDrive()}
            >
              <Cloud className="h-4 w-4" />
              {t('sync.connectDrive')}
            </Button>
          )}

          {driveError && (
            <p
              role="alert"
              className="text-xs text-[var(--status-danger-fg)] bg-[var(--status-danger-bg)] p-2.5 rounded-[var(--radius-md)]"
            >
              {driveError}
            </p>
          )}
        </section>

        {/* Theme & Custom Tokens */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {t('settings.appearance')}
          </h3>

          <div className="grid grid-cols-1 gap-2" role="group" aria-label={t('settings.appearance')}>
            {presets.map((preset) => {
              const selected = settings.theme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => void updateSettings({ theme: preset.id as ThemePresetId })}
                  className={`flex items-center justify-between p-3 rounded-[var(--radius-md)] border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      {t(preset.nameKey)}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {t(preset.descriptionKey)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span
                      className="h-4 w-4 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: preset.preview.bg }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-[var(--border-strong)]"
                      style={{ backgroundColor: preset.preview.accent }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {t('theme.customTokens')}
              </span>
              <button
                type="button"
                onClick={() => void updateSettings({ customTokens: {} })}
                className="inline-flex items-center gap-1 min-h-8 px-2 rounded-[var(--radius-sm)] text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                {t('theme.resetTokens')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {EDITABLE_THEME_TOKENS.map((token) => {
                const activePreset = themeRegistry.get(settings.theme);
                const computedVal =
                  typeof document !== 'undefined'
                    ? getComputedStyle(document.documentElement).getPropertyValue(token).trim()
                    : '';
                const colorVal =
                  settings.customTokens[token] ||
                  (computedVal.startsWith('#') ? computedVal : activePreset?.preview.accent ?? '');
                return (
                  <label
                    key={token}
                    className="flex items-center justify-between gap-2 p-2 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs"
                  >
                    <span className="font-mono text-xs truncate text-[var(--text-secondary)]">
                      {token}
                    </span>
                    <input
                      type="color"
                      aria-label={token}
                      value={colorVal}
                      onChange={(e) =>
                        void updateSettings({
                          customTokens: {
                            ...settings.customTokens,
                            [token]: e.target.value,
                          },
                        })
                      }
                      className="h-6 w-8 rounded cursor-pointer border-0 bg-transparent"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        {/* Data Backup, Sample Data & Clear All Data */}
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            {t('settings.dataBackup')}
          </h3>

          <div className="flex flex-col gap-2">
            <Button variant="secondary" onClick={handleExportJson}>
              <Download className="h-4 w-4" />
              {t('settings.exportJson')}
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = '';
              }}
            />
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" />
              {t('settings.importJson')}
            </Button>

            <Button
              variant="ghost"
              onClick={async () => {
                await loadSampleData();
                setStatusMsg(t('app.sampleLoaded'));
              }}
            >
              <Sparkles className="h-4 w-4" />
              {t('app.loadSample')}
            </Button>

            <Button variant="danger" onClick={() => void handleClearAll()}>
              <Trash2 className="h-4 w-4" />
              {t('settings.clearAllData')}
            </Button>
          </div>

          {statusMsg && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs text-[var(--status-success-fg)] bg-[var(--status-success-bg)] p-2.5 rounded-[var(--radius-md)]"
            >
              {statusMsg}
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}
