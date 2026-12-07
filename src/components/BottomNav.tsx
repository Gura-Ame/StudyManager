import { LayoutDashboard, Layers, FileText, Languages, Upload } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useStudyStore, type NavTab } from '@/store/useStudyStore';

const NAV_ITEMS: Array<{ id: NavTab; labelKey: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'errors', labelKey: 'nav.errors', icon: Layers },
  { id: 'handouts', labelKey: 'nav.handouts', icon: FileText },
  { id: 'vocab', labelKey: 'nav.vocab', icon: Languages },
  { id: 'import', labelKey: 'nav.import', icon: Upload },
];

export function BottomNav() {
  const { t } = useTranslation();
  const activeTab = useStudyStore((s) => s.activeTab);
  const setActiveTab = useStudyStore((s) => s.setActiveTab);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % NAV_ITEMS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = NAV_ITEMS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(NAV_ITEMS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <nav
      role="tablist"
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-[var(--z-nav)] min-h-[4rem] bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] px-1 py-1 grid grid-cols-5 gap-1"
    >
      {NAV_ITEMS.map(({ id, labelKey, icon: Icon }, idx) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => setActiveTab(id)}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[2.75rem] px-1 rounded-[var(--radius-md)] text-xs font-medium whitespace-nowrap overflow-hidden transition-colors cursor-pointer ${
              active
                ? 'text-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate max-w-full">{t(labelKey)}</span>
          </button>
        );
      })}
    </nav>
  );
}
