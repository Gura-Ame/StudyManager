import { Sparkles, Upload } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '@/components/ui';
import { widgetRegistry } from '@/core/registries/widgetRegistry';
import { useStudyStore } from '@/store/useStudyStore';

export function DashboardPage() {
  const { t } = useTranslation();
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const dashboardLayout = useStudyStore((s) => s.settings.dashboardLayout);
  const items = useStudyStore((s) => s.items);
  const quizzes = useStudyStore((s) => s.quizzes);
  const loadSampleData = useStudyStore((s) => s.loadSampleData);
  const setActiveTab = useStudyStore((s) => s.setActiveTab);

  const activeWidgets = useMemo(
    () => widgetRegistry.getOrdered(dashboardLayout),
    [dashboardLayout]
  );

  const isEmptyWorkspace =
    items.every((i) => Boolean(i.deletedAt)) && quizzes.every((q) => Boolean(q.deletedAt));

  return (
    <div className="space-y-4">
      {isEmptyWorkspace && (
        <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[var(--accent-primary)]">
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-[var(--text-primary)]">
              {t('app.emptyStateTitle')}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">{t('app.emptyStateDesc')}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button variant="primary" size="sm" onClick={() => void loadSampleData()}>
              <Sparkles className="h-4 w-4" />
              {t('app.loadSample')}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setActiveTab('import')}>
              <Upload className="h-4 w-4" />
              {t('nav.import')}
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activeWidgets.map((widget) => {
          const WidgetComponent = widget.component;
          return (
            <div
              key={widget.id}
              className={widget.defaultSpan === 'full' ? 'md:col-span-2' : 'md:col-span-1'}
            >
              <WidgetComponent selectedSubject={selectedSubject} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
