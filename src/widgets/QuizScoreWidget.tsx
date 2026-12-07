import { ArrowDownUp, BarChart3, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, DropdownSelect } from '@/components/ui';
import type { DashboardWidgetProps } from '@/core/registries/widgetRegistry';
import { computeQuizBuckets, getQuizPercentage } from '@/modules/quizzes/schema';
import { useStudyStore } from '@/store/useStudyStore';

type QuizSortBy = 'date' | 'score' | 'subject';
type SortDir = 'asc' | 'desc';
type BucketFilter = 'ALL' | '<60%' | '60-79%' | '80-89%' | '90-100%';

function matchesBucket(pct: number, bucket: BucketFilter): boolean {
  switch (bucket) {
    case '<60%':
      return pct < 60;
    case '60-79%':
      return pct >= 60 && pct < 80;
    case '80-89%':
      return pct >= 80 && pct < 90;
    case '90-100%':
      return pct >= 90;
    case 'ALL':
    default:
      return true;
  }
}

export function QuizScoreWidget({ selectedSubject }: DashboardWidgetProps) {
  const { t } = useTranslation();
  const quizzes = useStudyStore((s) => s.quizzes);
  const setQuizModalOpen = useStudyStore((s) => s.setQuizModalOpen);

  const [sortBy, setSortBy] = useState<QuizSortBy>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [bucketFilter, setBucketFilter] = useState<BucketFilter>('ALL');

  const subjectQuizzes = useMemo(() => {
    return quizzes.filter(
      (q) => !q.deletedAt && (selectedSubject === 'ALL' || q.subject === selectedSubject)
    );
  }, [quizzes, selectedSubject]);

  const buckets = useMemo(() => computeQuizBuckets(subjectQuizzes), [subjectQuizzes]);
  const maxBucketCount = Math.max(1, ...buckets.map((b) => b.count));

  const sortedAndFilteredQuizzes = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return subjectQuizzes
      .filter((q) => matchesBucket(getQuizPercentage(q), bucketFilter))
      .sort((a, b) => {
        if (sortBy === 'score') {
          const diff = getQuizPercentage(a) - getQuizPercentage(b);
          if (diff !== 0) return diff * dir;
        } else if (sortBy === 'subject') {
          const cmp = a.subject.localeCompare(b.subject);
          if (cmp !== 0) return cmp * dir;
        }
        return a.date.localeCompare(b.date) * dir;
      });
  }, [subjectQuizzes, bucketFilter, sortBy, sortDir]);

  const averagePct = useMemo(() => {
    if (sortedAndFilteredQuizzes.length === 0) return 0;
    const total = sortedAndFilteredQuizzes.reduce((sum, q) => sum + getQuizPercentage(q), 0);
    return Math.round(total / sortedAndFilteredQuizzes.length);
  }, [sortedAndFilteredQuizzes]);

  const chartQuizzes = sortedAndFilteredQuizzes.slice(0, 8);

  return (
    <Card className="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]"
          >
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('dashboard.quizScoreTitle')}
            </h2>
            {sortedAndFilteredQuizzes.length > 0 && (
              <p className="text-xs text-[var(--text-secondary)]">
                {t('dashboard.averageScore')}: {averagePct}% ·{' '}
                {t('dashboard.quizCount', { count: sortedAndFilteredQuizzes.length })}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subjectQuizzes.length > 0 && (
            <>
              <DropdownSelect
                ariaLabel={t('quiz.sortBy')}
                size="sm"
                value={sortBy}
                onChange={(val) => setSortBy(val as QuizSortBy)}
                options={[
                  { value: 'date', label: t('quiz.sortDate') },
                  { value: 'score', label: t('quiz.sortScore') },
                  { value: 'subject', label: t('quiz.sortSubject') },
                ]}
              />

              <Button
                size="sm"
                variant="secondary"
                aria-label={t('quiz.toggleSortDir')}
                aria-pressed={sortDir === 'asc'}
                onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              >
                <ArrowDownUp className="h-3.5 w-3.5" />
                <span>{sortDir === 'asc' ? t('quiz.sortAsc') : t('quiz.sortDesc')}</span>
              </Button>
            </>
          )}

          <Button size="sm" variant="primary" onClick={() => setQuizModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t('dashboard.addQuiz')}
          </Button>
        </div>
      </div>

      {subjectQuizzes.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
          {t('dashboard.quizScoreEmpty')}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Interactive Score Bucket Distribution Filter */}
          <div className="space-y-2" role="group" aria-label={t('quiz.bucketFilter')}>
            {buckets.map((bucket) => {
              const widthPct = Math.round((bucket.count / maxBucketCount) * 100);
              const selected = bucketFilter === bucket.label;
              return (
                <button
                  key={bucket.label}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setBucketFilter((prev) =>
                      prev === bucket.label ? 'ALL' : (bucket.label as BucketFilter)
                    )
                  }
                  className={`w-full flex items-center gap-2.5 text-xs p-1.5 rounded-[var(--radius-sm)] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-subtle)] ring-1 ring-[var(--accent-primary)]'
                      : 'hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="w-14 font-mono text-left text-[var(--text-secondary)] shrink-0">
                    {bucket.label}
                  </span>
                  <div className="flex-1 h-4 rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-primary)] transition-all rounded-[var(--radius-sm)]"
                      style={{ width: `${bucket.count === 0 ? 0 : Math.max(8, widthPct)}%` }}
                    />
                  </div>
                  <span className="w-6 text-right font-semibold text-[var(--text-primary)]">
                    {bucket.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Score Trend Chart */}
          <div
            className="flex items-end gap-2 min-h-28 p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            role="img"
            aria-label={t('dashboard.quizScoreTitle')}
          >
            {chartQuizzes.length === 0 ? (
              <div className="w-full text-center text-xs text-[var(--text-secondary)] self-center">
                {t('quiz.noBucketMatches')}
              </div>
            ) : (
              chartQuizzes.map((quiz) => {
                const pct = getQuizPercentage(quiz);
                const toneColor =
                  pct < 60
                    ? 'var(--fsrs-again-fg)'
                    : pct < 80
                      ? 'var(--fsrs-hard-fg)'
                      : pct < 90
                        ? 'var(--fsrs-good-fg)'
                        : 'var(--fsrs-easy-fg)';
                return (
                  <div
                    key={quiz.id}
                    title={`${quiz.subject} - ${quiz.title} (${quiz.date}): ${quiz.score}/${quiz.maxScore} (${pct}%)`}
                    className="flex-1 flex flex-col items-center justify-end gap-1 h-24 min-w-0"
                  >
                    <span className="text-xs font-mono text-[var(--text-secondary)]">
                      {pct}%
                    </span>
                    <div className="w-full max-w-8 flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-[var(--radius-sm)] transition-all"
                        style={{
                          height: `${Math.max(10, pct)}%`,
                          backgroundColor: toneColor,
                        }}
                      />
                    </div>
                    <span className="text-xs truncate max-w-full text-[var(--text-muted)]">
                      {quiz.date.slice(5)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {sortedAndFilteredQuizzes.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)] list-none m-0 p-0">
          {sortedAndFilteredQuizzes.slice(0, 8).map((q) => (
            <li key={q.id}>
              <Badge tone="neutral">
                {q.subject}: {q.title} ({q.score}/{q.maxScore} · {getQuizPercentage(q)}%)
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
