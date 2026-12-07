import { Check, Clock } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card } from '@/components/ui';
import { getDaysDelta, getDaysSinceLastReview } from '@/core/fsrs/fsrsEngine';
import type { SchedulableItem } from '@/core/fsrs/types';
import type { DashboardWidgetProps } from '@/core/registries/widgetRegistry';
import type { HandoutPayload } from '@/modules/handouts/schema';
import { useStudyStore } from '@/store/useStudyStore';

export function StaleHandoutsWidget({ selectedSubject }: DashboardWidgetProps) {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const reviewItem = useStudyStore((s) => s.reviewItem);

  const staleHandouts = useMemo(() => {
    const now = new Date();
    return items
      .filter(
        (i): i is SchedulableItem<HandoutPayload> =>
          i.moduleType === 'handout_reminder' &&
          !i.deletedAt &&
          (selectedSubject === 'ALL' || i.subject === selectedSubject)
      )
      .sort((a, b) => {
        const dueDiff = Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due);
        if (dueDiff !== 0) return dueDiff;
        const aElapsed = getDaysSinceLastReview(a.fsrs, a.createdAt, now);
        const bElapsed = getDaysSinceLastReview(b.fsrs, b.createdAt, now);
        return bElapsed - aElapsed;
      })
      .slice(0, 5);
  }, [items, selectedSubject]);

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--urgency-today-bg)] text-[var(--urgency-today-fg)]">
          <Clock className="h-4 w-4" />
        </span>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {t('dashboard.staleHandoutsTitle')}
        </h2>
      </div>

      {staleHandouts.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
          {t('dashboard.staleHandoutsEmpty')}
        </p>
      ) : (
        <div className="space-y-2">
          {staleHandouts.map((item) => {
            const delta = getDaysDelta(item.fsrs.due);
            const elapsed = getDaysSinceLastReview(item.fsrs, item.createdAt);
            const tone = delta < 0 ? 'overdue' : delta === 0 ? 'today' : 'upcoming';
            const countdownLabel =
              delta < 0
                ? t('handout.overdueDays', { count: Math.abs(delta) })
                : delta === 0
                  ? t('handout.dueToday')
                  : t('handout.dueInDays', { count: delta });

            return (
              <div
                key={item.id}
                className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={tone}>{countdownLabel}</Badge>
                    <Badge tone="neutral">{t('dashboard.elapsedDays', { count: elapsed })}</Badge>
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {item.payload.pageRange}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                    [{item.subject}] {item.payload.handoutTitle}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  className="shrink-0"
                  onClick={() => void reviewItem(item.id, 'Good', item.payload.examDate)}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t('handout.quickReviewGood')}</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
