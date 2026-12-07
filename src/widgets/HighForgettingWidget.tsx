import { BrainCircuit, Play } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownMath } from '@/components/MarkdownMath';
import { Badge, Button, Card } from '@/components/ui';
import { getRetrievability } from '@/core/fsrs/fsrsEngine';
import type { SchedulableItem } from '@/core/fsrs/types';
import type { DashboardWidgetProps } from '@/core/registries/widgetRegistry';
import type { ErrorCardPayload } from '@/modules/error-cards/schema';
import { useStudyStore } from '@/store/useStudyStore';

export function HighForgettingWidget({ selectedSubject }: DashboardWidgetProps) {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const startFlashcardSession = useStudyStore((s) => s.startFlashcardSession);

  const vulnerable = useMemo(() => {
    const now = new Date();
    return items
      .filter(
        (i): i is SchedulableItem<ErrorCardPayload> =>
          i.moduleType === 'error_card' &&
          !i.deletedAt &&
          (selectedSubject === 'ALL' || i.subject === selectedSubject)
      )
      .map((card) => ({
        card,
        r: getRetrievability(card.fsrs, now),
      }))
      .sort((a, b) => {
        if (a.r !== b.r) return a.r - b.r;
        return b.card.fsrs.lapses - a.card.fsrs.lapses;
      })
      .slice(0, 5);
  }, [items, selectedSubject]);

  return (
    <Card className="p-4 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--fsrs-again-bg)] text-[var(--fsrs-again-fg)]">
              <BrainCircuit className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('dashboard.highForgettingTitle')}
            </h2>
          </div>
          {vulnerable.length > 0 && (
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                startFlashcardSession(
                  vulnerable.map((v) => v.card.id),
                  'dashboard'
                )
              }
            >
              <Play className="h-3.5 w-3.5" />
              {t('dashboard.practiceNow')}
            </Button>
          )}
        </div>

        {vulnerable.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
            {t('dashboard.highForgettingEmpty')}
          </p>
        ) : (
          <div className="space-y-2">
            {vulnerable.map(({ card, r }) => {
              const pct = Math.round(r * 100);
              return (
                <div
                  key={card.id}
                  className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Badge tone="accent">{card.subject}</Badge>
                      {card.fsrs.lapses > 0 && (
                        <Badge tone="overdue">
                          {t('dashboard.lapsesCount', { count: card.fsrs.lapses })}
                        </Badge>
                      )}
                    </div>
                    <Badge tone={card.fsrs.reps === 0 ? 'neutral' : pct < 75 ? 'overdue' : 'today'}>
                      {card.fsrs.reps === 0
                        ? t('fsrs.newCard')
                        : t('dashboard.retrievability', { percent: pct })}
                    </Badge>
                  </div>
                  <div className="text-xs line-clamp-2">
                    <MarkdownMath content={card.payload.questionMd} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
