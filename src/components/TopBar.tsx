import {
  BookOpen,
  LayoutDashboard,
  Layers,
  FileText,
  Languages,
  Upload,
  Settings,
  Palette,
} from 'lucide-react';
import { useMemo, useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { themeRegistry, type ThemePresetId } from '@/core/registries/themeRegistry';
import type { SupportedLanguage } from '@/core/sync/types';
import { useStudyStore, type NavTab } from '@/store/useStudyStore';
import { SyncPill } from './SyncPill';
import { DropdownSelect } from './ui';

const NAV_ITEMS: Array<{ id: NavTab; labelKey: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'errors', labelKey: 'nav.errors', icon: Layers },
  { id: 'handouts', labelKey: 'nav.handouts', icon: FileText },
  { id: 'vocab', labelKey: 'nav.vocab', icon: Languages },
  { id: 'import', labelKey: 'nav.import', icon: Upload },
];

const LANG_OPTIONS: Array<{ id: SupportedLanguage; label: string; fullName: string }> = [
  { id: 'zh-TW', label: '繁', fullName: '繁體中文' },
  { id: 'ja', label: '日', fullName: '日本語' },
  { id: 'en', label: 'EN', fullName: 'English' },
];

export function TopBar() {
  const { t } = useTranslation();
  const activeTab = useStudyStore((s) => s.activeTab);
  const setActiveTab = useStudyStore((s) => s.setActiveTab);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const setSelectedSubject = useStudyStore((s) => s.setSelectedSubject);
  const items = useStudyStore((s) => s.items);
  const quizzes = useStudyStore((s) => s.quizzes);
  const settings = useStudyStore((s) => s.settings);
  const updateSettings = useStudyStore((s) => s.updateSettings);
  const settingsDrawerOpen = useStudyStore((s) => s.settingsDrawerOpen);
  const setSettingsDrawerOpen = useStudyStore((s) => s.setSettingsDrawerOpen);
  const syncSnapshot = useStudyStore((s) => s.syncSnapshot);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const subjectOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (!item.deletedAt && item.subject.trim()) {
        set.add(item.subject.trim());
      }
    }
    for (const quiz of quizzes) {
      if (!quiz.deletedAt && quiz.subject.trim()) {
        set.add(quiz.subject.trim());
      }
    }
    return [
      { value: 'ALL', label: t('app.allSubjects') },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b))
        .map((subj) => ({ value: subj, label: subj })),
    ];
  }, [items, quizzes, t]);

  const cycleTheme = () => {
    const presets = themeRegistry.getAll();
    const idx = presets.findIndex((p) => p.id === settings.theme);
    const next = presets[(idx + 1) % presets.length];
    if (next) {
      void updateSettings({ theme: next.id as ThemePresetId });
    }
  };

  const cycleLanguage = () => {
    const idx = LANG_OPTIONS.findIndex((l) => l.id === settings.language);
    const next = LANG_OPTIONS[(idx + 1) % LANG_OPTIONS.length];
    if (next) {
      void updateSettings({ language: next.id });
    }
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % NAV_ITEMS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = NAV_ITEMS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const target = NAV_ITEMS[nextIndex];
      setActiveTab(target.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const currentLang = LANG_OPTIONS.find((l) => l.id === settings.language) ?? LANG_OPTIONS[0];

  return (
    <header className="sticky top-0 z-[var(--z-nav)] min-h-[3.5rem] bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] backdrop-blur-sm">
      <div className="max-w-6xl mx-auto min-h-[3.5rem] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Brand + Global Subject Filter */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            aria-label={t('app.title')}
            className="flex items-center gap-2 font-bold text-base text-[var(--text-primary)] shrink-0 cursor-pointer rounded-[var(--radius-md)] whitespace-nowrap"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] shrink-0"
            >
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="hidden lg:inline">{t('app.title')}</span>
          </button>

          <DropdownSelect
            ariaLabel={t('app.subjectFilter')}
            size="sm"
            value={selectedSubject}
            onChange={setSelectedSubject}
            options={subjectOptions}
            className="max-w-[9.5rem]"
          />
        </div>

        {/* Center: Desktop Tabs (>= md) */}
        <nav
          className="hidden md:flex items-center gap-1 min-w-0 overflow-x-auto"
          role="tablist"
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map(({ id, labelKey, icon: Icon }, idx) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 min-h-[2.25rem] px-2.5 lg:px-3 py-1.5 rounded-[var(--radius-md)] text-xs lg:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t(labelKey)}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Sync Pill, Theme Switcher, Language Switcher, Account / Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <SyncPill />

          <button
            type="button"
            onClick={cycleTheme}
            title={t('theme.switcher')}
            aria-label={t('theme.switcher')}
            className="inline-flex items-center justify-center min-h-[2.25rem] min-w-[2.25rem] rounded-[var(--radius-md)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] cursor-pointer shrink-0"
          >
            <Palette className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={cycleLanguage}
            title={`Language: ${currentLang.fullName}`}
            aria-label={`Switch language (${currentLang.fullName})`}
            className="inline-flex items-center justify-center min-h-[2.25rem] px-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] whitespace-nowrap cursor-pointer shrink-0"
          >
            {currentLang.label}
          </button>

          <button
            type="button"
            onClick={() => setSettingsDrawerOpen(true)}
            title={t('settings.title')}
            aria-label={t('settings.title')}
            aria-expanded={settingsDrawerOpen}
            aria-haspopup="dialog"
            className="inline-flex items-center justify-center min-h-[2.25rem] min-w-[2.25rem] rounded-[var(--radius-full)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] overflow-hidden cursor-pointer shrink-0"
          >
            {syncSnapshot.user?.picture ? (
              <img
                src={syncSnapshot.user.picture}
                alt={syncSnapshot.user.name}
                className="h-9 w-9 object-cover"
              />
            ) : (
              <Settings className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
