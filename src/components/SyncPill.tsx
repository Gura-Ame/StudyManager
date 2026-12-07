import { Cloud, CloudOff, AlertCircle, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { syncManager } from '@/core/sync/syncManager';
import { useStudyStore } from '@/store/useStudyStore';

export function SyncPill() {
  const { t } = useTranslation();
  const syncSnapshot = useStudyStore((s) => s.syncSnapshot);
  const setSettingsDrawerOpen = useStudyStore((s) => s.setSettingsDrawerOpen);

  const handleClick = () => {
    if (syncSnapshot.isSignedIn) {
      void syncManager.syncNow();
    } else {
      setSettingsDrawerOpen(true);
    }
  };

  let label = t('sync.idle');
  let styleClass =
    'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]';
  let Icon = Cloud;

  if (syncSnapshot.hasRememberedSession && !syncSnapshot.isSignedIn && syncSnapshot.syncStatus === 'IDLE') {
    label = t('sync.reconnectShort');
    styleClass =
      'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-transparent';
  } else {
    switch (syncSnapshot.syncStatus) {
      case 'SYNCED':
        label = t('sync.synced');
        styleClass =
          'bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-transparent';
        Icon = CheckCircle2;
        break;
      case 'DIRTY':
        label = t('sync.dirty');
        styleClass =
          'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-transparent';
        Icon = Cloud;
        break;
      case 'SYNCING':
        label = t('sync.syncing');
        styleClass = 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-transparent';
        Icon = RefreshCw;
        break;
      case 'SYNC_ERROR':
        label = t('sync.error');
        styleClass =
          'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-transparent';
        Icon = AlertCircle;
        break;
      case 'OFFLINE':
        label = t('sync.offline');
        styleClass =
          'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]';
        Icon = CloudOff;
        break;
      case 'IDLE':
      default:
        label = t('sync.idle');
        break;
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-live="polite"
      aria-label={syncSnapshot.lastError ?? label}
      title={syncSnapshot.lastError ?? label}
      className={`inline-flex items-center gap-1.5 min-h-9 px-2.5 py-1 rounded-[var(--radius-full)] border text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer ${styleClass}`}
    >
      <Icon
        aria-hidden="true"
        className={`h-3.5 w-3.5 ${syncSnapshot.syncStatus === 'SYNCING' ? 'animate-spin' : ''}`}
      />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
