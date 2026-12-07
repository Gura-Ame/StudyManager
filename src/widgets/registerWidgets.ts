import { widgetRegistry } from '@/core/registries/widgetRegistry';
import { HighForgettingWidget } from './HighForgettingWidget';
import { QuizScoreWidget } from './QuizScoreWidget';
import { StaleHandoutsWidget } from './StaleHandoutsWidget';

export function registerDashboardWidgets(): void {
  widgetRegistry.register({
    id: 'high-forgetting-errors',
    titleKey: 'dashboard.highForgettingTitle',
    defaultSpan: 'half',
    component: HighForgettingWidget,
  });

  widgetRegistry.register({
    id: 'stale-handouts',
    titleKey: 'dashboard.staleHandoutsTitle',
    defaultSpan: 'half',
    component: StaleHandoutsWidget,
  });

  widgetRegistry.register({
    id: 'quiz-distribution',
    titleKey: 'dashboard.quizScoreTitle',
    defaultSpan: 'full',
    component: QuizScoreWidget,
  });
}
