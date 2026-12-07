import { Check, Pencil, Plus, Trash2, Calendar } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownMath } from '@/components/MarkdownMath';
import { Badge, Button, Card } from '@/components/ui';
import { getDaysDelta } from '@/core/fsrs/fsrsEngine';
import type { Rating, SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import { HandoutFormModal } from './HandoutFormModal';
import type { HandoutPayload } from './schema';

const HANDOUT_RATINGS: Array<{ rating: Rating; labelKey: string; bgVar: string; fgVar: string }> = [
  { rating: 'Hard', labelKey: 'fsrs.hard', bgVar: 'var(--fsrs-hard-bg)', fgVar: 'var(--fsrs-hard-fg)' },
  { rating: 'Good', labelKey: 'fsrs.good', bgVar: 'var(--fsrs-good-bg)', fgVar: 'var(--fsrs-good-fg)' },
  { rating: 'Easy', labelKey: 'fsrs.easy', bgVar: 'var(--fsrs-easy-bg)', fgVar: 'var(--fsrs-easy-fg)' },
];

export function HandoutsPage() {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const reviewItem = useStudyStore((s) => s.reviewItem);
  const deleteItem = useStudyStore((s) => s.deleteItem);

  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SchedulableItem<HandoutPayload> | null>(null);

  const handouts = useMemo(() => {
    return items
      .filter(
        (i): i is SchedulableItem<HandoutPayload> =>
          i.moduleType === 'handout_reminder' &&
          !i.deletedAt &&
          (selectedSubject === 'ALL' || i.subject === selectedSubject)
      )
      .sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due));
  }, [items, selectedSubject]);

  const handleReview = async (item: SchedulableItem<HandoutPayload>, rating: Rating) => {
    await reviewItem(item.id, rating, item.payload.examDate);
    setExpandedReviewId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('handout.title')}</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('handout.subtitle')}</p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setEditingItem(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          {t('handout.addHandout')}
        </Button>
      </div>

      {handouts.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--text-secondary)]">
          {t('handout.noHandouts')}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {handouts.map((item) => {
            const delta = getDaysDelta(item.fsrs.due);
            const countdownTone = delta < 0 ? 'overdue' : delta === 0 ? 'today' : 'upcoming';
            const countdownText =
              delta < 0
                ? t('handout.overdueDays', { count: Math.abs(delta) })
                : delta === 0
                  ? t('handout.dueToday')
                  : t('handout.dueInDays', { count: delta });

            const examDelta = item.payload.examDate
              ? getDaysDelta(item.payload.examDate)
              : null;

            const isSelectingRating = expandedReviewId === item.id;

            return (
              <Card key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={countdownTone}>{countdownText}</Badge>
                    <Badge tone="accent">{item.subject}</Badge>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                      {item.payload.pageRange}
                    </span>
                    {examDelta !== null && examDelta >= 0 && (
                      <Badge tone={examDelta <= 14 ? 'today' : 'neutral'}>
                        <Calendar className="h-3 w-3" />
                        {examDelta === 0
                          ? t('handout.examToday')
                          : t('handout.examCountdown', { count: examDelta })}
                      </Badge>
                    )}
                  </div>

                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.payload.handoutTitle}
                  </div>

                  {item.payload.note && (
                    <div className="text-xs text-[var(--text-secondary)]">
                      <MarkdownMath content={item.payload.note} />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {isSelectingRating ? (
                    <div
                      className="flex items-center gap-1.5"
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setExpandedReviewId(null);
                      }}
                    >
                      {HANDOUT_RATINGS.map(({ rating, labelKey, bgVar, fgVar }) => (
                        <button
                          key={rating}
                          type="button"
                          onClick={() => void handleReview(item, rating)}
                          style={{ backgroundColor: bgVar, color: fgVar }}
                          className="min-h-10 px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-semibold hover:opacity-90 cursor-pointer"
                        >
                          {t(labelKey)}
                        </button>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={t('app.cancel')}
                        onClick={() => setExpandedReviewId(null)}
                      >
                        ✕
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        aria-expanded={isSelectingRating}
                        onClick={() => setExpandedReviewId(item.id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t('handout.markReviewed')}
                      </Button>
                      <button
                        type="button"
                        aria-label={t('app.edit')}
                        onClick={() => {
                          setEditingItem(item);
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
                            void deleteItem(item.id);
                          }
                        }}
                        className="min-h-9 min-w-9 inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <HandoutFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingItem={editingItem}
        defaultSubject={selectedSubject}
      />
    </div>
  );
}
