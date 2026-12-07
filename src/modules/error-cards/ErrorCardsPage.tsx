import { Play, Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownMath } from '@/components/MarkdownMath';
import { Badge, Button, Card, DropdownSelect, Input } from '@/components/ui';
import { getDaysDelta, getRetrievability } from '@/core/fsrs/fsrsEngine';
import type { SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import { ErrorCardFormModal } from './ErrorCardFormModal';
import type { ErrorCardPayload } from './schema';
import { ScopedFlashcardPlayer } from './ScopedFlashcardPlayer';

type StatusFilter = 'ALL' | 'DUE' | 'HIGH_FORGETTING';

export function ErrorCardsPage() {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const setSelectedSubject = useStudyStore((s) => s.setSelectedSubject);
  const activeFlashcardSession = useStudyStore((s) => s.activeFlashcardSession);
  const startFlashcardSession = useStudyStore((s) => s.startFlashcardSession);
  const endFlashcardSession = useStudyStore((s) => s.endFlashcardSession);
  const deleteItem = useStudyStore((s) => s.deleteItem);

  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SchedulableItem<ErrorCardPayload> | null>(null);

  const allErrorCards = useMemo(
    () =>
      items.filter(
        (i): i is SchedulableItem<ErrorCardPayload> =>
          i.moduleType === 'error_card' && !i.deletedAt
      ),
    [items]
  );

  const subjects = useMemo(() => {
    const s = new Set<string>();
    for (const c of allErrorCards) {
      if (c.subject) s.add(c.subject);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allErrorCards]);

  const availableTags = useMemo(() => {
    const s = new Set<string>();
    for (const c of allErrorCards) {
      if (selectedSubject !== 'ALL' && c.subject !== selectedSubject) continue;
      for (const tag of c.tags) s.add(tag);
    }
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allErrorCards, selectedSubject]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();

    return allErrorCards
      .filter((card) => {
        if (selectedSubject !== 'ALL' && card.subject !== selectedSubject) {
          return false;
        }
        if (selectedTags.length > 0) {
          const cardTagSet = new Set(card.tags);
          if (!selectedTags.some((tag) => cardTagSet.has(tag))) {
            return false;
          }
        }
        if (statusFilter === 'DUE') {
          if (getDaysDelta(card.fsrs.due, now) > 0) return false;
        } else if (statusFilter === 'HIGH_FORGETTING') {
          const r = getRetrievability(card.fsrs, now);
          const isHighRisk = (card.fsrs.reps > 0 && r < 0.85) || card.fsrs.lapses > 0;
          if (!isHighRisk) return false;
        }
        if (q) {
          const haystack = [
            card.subject,
            card.tags.join(' '),
            card.payload.questionMd,
            card.payload.answerMd,
            card.payload.mistakeReason,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due));
  }, [allErrorCards, selectedSubject, selectedTags, statusFilter, searchQuery]);

  if (activeFlashcardSession) {
    return (
      <ScopedFlashcardPlayer
        cardIds={activeFlashcardSession.cardIds}
        onExit={endFlashcardSession}
      />
    );
  }

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const hasActiveFilters =
    selectedSubject !== 'ALL' ||
    selectedTags.length > 0 ||
    statusFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  return (
    <div className="space-y-4">
      {/* Sticky Header CTA + Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('error.title')}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t('error.addError')}
          </Button>
          <Button
            variant="primary"
            disabled={filteredCards.length === 0}
            onClick={() =>
              startFlashcardSession(
                filteredCards.map((c) => c.id),
                'errors'
              )
            }
          >
            <Play className="h-4 w-4" />
            {t('error.startFilteredSession', { count: filteredCards.length })}
          </Button>
        </div>
      </div>

      {/* Filter & Browse Controls */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('error.searchPlaceholder')}
            />
          </div>

          <DropdownSelect
            ariaLabel={t('app.subjectFilter')}
            value={selectedSubject}
            onChange={setSelectedSubject}
            options={[
              { value: 'ALL', label: t('app.allSubjects') },
              ...subjects.map((subj) => ({ value: subj, label: subj })),
            ]}
            className="w-full"
          />
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('error.statusFilter')}>
            {(
              [
                ['ALL', 'error.statusAll'],
                ['DUE', 'error.statusDue'],
                ['HIGH_FORGETTING', 'error.statusHighForgetting'],
              ] as const
            ).map(([status, labelKey]) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-9 px-3 py-1 rounded-[var(--radius-full)] text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-transparent'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(labelKey)}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedSubject('ALL');
                setSelectedTags([]);
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              {t('error.clearFilters')}
            </button>
          )}
        </div>

        {/* Multi-select Tag Chips */}
        {availableTags.length > 0 && (
          <div
            className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]"
            role="group"
            aria-label={t('error.tags')}
          >
            {availableTags.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTag(tag)}
                  className={`min-h-8 px-2.5 py-0.5 rounded-[var(--radius-full)] text-xs font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Scannable Error Card List */}
      {filteredCards.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('error.noMatches')}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredCards.map((card) => {
            const delta = getDaysDelta(card.fsrs.due);
            const r = Math.round(getRetrievability(card.fsrs) * 100);
            const dueTone = delta < 0 ? 'overdue' : delta === 0 ? 'today' : 'upcoming';
            const dueLabel =
              delta < 0
                ? t('handout.overdueDays', { count: Math.abs(delta) })
                : delta === 0
                  ? t('handout.dueToday')
                  : t('handout.dueInDays', { count: delta });

            return (
              <Card key={card.id} className="p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="accent">{card.subject}</Badge>
                    <Badge tone={dueTone}>{dueLabel}</Badge>
                    <Badge tone="neutral">
                      {card.fsrs.reps === 0
                        ? t('fsrs.newCard')
                        : t('dashboard.retrievability', { percent: r })}
                    </Badge>
                    {card.tags.map((tag) => (
                      <Badge key={tag} tone="neutral">
                        #{tag}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={t('app.edit')}
                      onClick={() => {
                        setEditingItem(card);
                        setFormOpen(true);
                      }}
                      className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={t('app.delete')}
                      onClick={() => {
                        if (window.confirm(t('app.confirmDelete'))) {
                          void deleteItem(card.id);
                        }
                      }}
                      className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="text-sm">
                  <MarkdownMath content={card.payload.questionMd} />
                </div>

                <div className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-3 py-2 rounded-[var(--radius-md)] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {t('error.mistakeReason')}
                  </div>
                  <MarkdownMath content={card.payload.mistakeReason} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ErrorCardFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingItem={editingItem}
        defaultSubject={selectedSubject}
      />
    </div>
  );
}
