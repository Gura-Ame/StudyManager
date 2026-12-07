import { AlertTriangle, ArrowLeft, CheckCircle2, Eye } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownMath } from '@/components/MarkdownMath';
import { Badge, Button, Card } from '@/components/ui';
import { previewSchedule } from '@/core/fsrs/fsrsEngine';
import type { Rating, SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import type { ErrorCardPayload } from './schema';

interface ScopedFlashcardPlayerProps {
  cardIds: string[];
  onExit: () => void;
}

const RATINGS: Array<{
  rating: Rating;
  shortcut: string;
  labelKey: string;
  bgVar: string;
  fgVar: string;
}> = [
  { rating: 'Again', shortcut: '1', labelKey: 'fsrs.again', bgVar: 'var(--fsrs-again-bg)', fgVar: 'var(--fsrs-again-fg)' },
  { rating: 'Hard', shortcut: '2', labelKey: 'fsrs.hard', bgVar: 'var(--fsrs-hard-bg)', fgVar: 'var(--fsrs-hard-fg)' },
  { rating: 'Good', shortcut: '3', labelKey: 'fsrs.good', bgVar: 'var(--fsrs-good-bg)', fgVar: 'var(--fsrs-good-fg)' },
  { rating: 'Easy', shortcut: '4', labelKey: 'fsrs.easy', bgVar: 'var(--fsrs-easy-bg)', fgVar: 'var(--fsrs-easy-fg)' },
];

export function ScopedFlashcardPlayer({ cardIds, onExit }: ScopedFlashcardPlayerProps) {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const reviewItem = useStudyStore((s) => s.reviewItem);
  const settingsDrawerOpen = useStudyStore((s) => s.settingsDrawerOpen);

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const queue = useMemo(() => {
    const map = new Map<string, SchedulableItem<ErrorCardPayload>>();
    for (const item of items) {
      if (item.moduleType === 'error_card' && !item.deletedAt) {
        map.set(item.id, item as SchedulableItem<ErrorCardPayload>);
      }
    }
    return cardIds
      .map((id) => map.get(id))
      .filter((c): c is SchedulableItem<ErrorCardPayload> => Boolean(c));
  }, [cardIds, items]);

  const currentCard = queue[index];

  const previews = useMemo(() => {
    if (!currentCard || !revealed) return null;
    return previewSchedule(currentCard.fsrs);
  }, [currentCard, revealed]);

  const handleRate = useCallback(
    async (rating: Rating) => {
      if (!currentCard) return;
      await reviewItem(currentCard.id, rating);
      setRevealed(false);
      setIndex((prev) => prev + 1);
    },
    [currentCard, reviewItem]
  );

  // Keyboard shortcuts: Space/Enter to reveal, 1-4 to rate, Escape to exit
  useEffect(() => {
    if (settingsDrawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return;
      }

      if (!currentCard) return;

      if (!revealed) {
        if (e.key === ' ' || e.key === 'Enter') {
          if (tagName === 'BUTTON') return;
          e.preventDefault();
          setRevealed(true);
        }
        return;
      }

      const matched = RATINGS.find((r) => r.shortcut === e.key);
      if (matched) {
        e.preventDefault();
        void handleRate(matched.rating);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentCard, revealed, handleRate, onExit, settingsDrawerOpen]);

  const formatInterval = (minutesDelta: number, scheduledDays: number): string => {
    if (scheduledDays >= 1) {
      return t('fsrs.intervalDays', { count: scheduledDays });
    }
    if (minutesDelta >= 60) {
      return t('fsrs.intervalHours', { count: Math.round(minutesDelta / 60) });
    }
    return t('fsrs.intervalMinutes', { count: Math.max(1, minutesDelta) });
  };

  if (queue.length === 0 || index >= queue.length) {
    return (
      <Card className="p-8 text-center space-y-4">
        <div
          aria-hidden="true"
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success-fg)] mx-auto"
        >
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">
          {t('error.sessionCompleteTitle')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          {t('error.sessionCompleteDesc', { count: queue.length })}
        </p>
        <Button variant="primary" onClick={onExit}>
          {t('error.backToList')}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Session Header */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" aria-keyshortcuts="Escape" onClick={onExit}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('error.exitSession')}
        </Button>
        <div role="status" aria-live="polite">
          <Badge tone="accent">
            {t('error.sessionProgress', { current: index + 1, total: queue.length })}
          </Badge>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={queue.length}
        aria-valuenow={index + (revealed ? 1 : 0)}
        aria-label={t('error.sessionProgress', { current: index + 1, total: queue.length })}
        className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden"
      >
        <div
          className="h-full bg-[var(--accent-primary)] transition-all"
          style={{ width: `${Math.round(((index + (revealed ? 0.5 : 0)) / queue.length) * 100)}%` }}
        />
      </div>

      {/* Flashcard Surface */}
      <Card className="p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">{currentCard.subject}</Badge>
          {currentCard.tags.map((tag) => (
            <Badge key={tag} tone="neutral">
              #{tag}
            </Badge>
          ))}
        </div>

        {/* Front: Question */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {t('error.question')}
          </div>
          <div className="text-base">
            <MarkdownMath content={currentCard.payload.questionMd} />
          </div>
        </div>

        {!revealed ? (
          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col items-center gap-2">
            <Button
              variant="primary"
              size="lg"
              aria-keyshortcuts="Space"
              className="w-full sm:w-auto min-w-56"
              onClick={() => setRevealed(true)}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              {t('error.showAnswer')}
            </Button>
            <span className="text-xs text-[var(--text-secondary)]">
              {t('error.keyboardHintReveal')}
            </span>
          </div>
        ) : (
          <div className="pt-5 border-t border-[var(--border-subtle)] space-y-5" aria-live="polite">
            {/* Back: Answer */}
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {t('error.answer')}
              </div>
              <MarkdownMath content={currentCard.payload.answerMd} />
            </div>

            {/* Highlighted Mistake Reason Callout */}
            <div className="rounded-[var(--radius-md)] p-4 bg-[var(--status-warning-bg)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--status-warning-fg)]">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>{t('error.mistakeReason')}</span>
              </div>
              <MarkdownMath content={currentCard.payload.mistakeReason} />
            </div>

            {/* 4 FSRS Rating Buttons */}
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {RATINGS.map(({ rating, shortcut, labelKey, bgVar, fgVar }) => {
                  const preview = previews?.[rating];
                  return (
                    <button
                      key={rating}
                      type="button"
                      aria-keyshortcuts={shortcut}
                      onClick={() => void handleRate(rating)}
                      style={{ backgroundColor: bgVar, color: fgVar }}
                      className="min-h-14 px-3 py-2 rounded-[var(--radius-md)] font-semibold text-sm flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-98 hover:opacity-90 cursor-pointer"
                    >
                      <span>
                        <kbd className="text-xs opacity-75 mr-1 font-mono">[{shortcut}]</kbd>
                        {t(labelKey)}
                      </span>
                      {preview && (
                        <span className="text-xs font-normal opacity-90">
                          {formatInterval(preview.minutesDelta, preview.scheduledDays)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-xs text-[var(--text-muted)]">
                {t('error.keyboardHintRate')}
              </p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
