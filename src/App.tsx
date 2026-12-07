import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomNav } from '@/components/BottomNav';
import { SettingsDrawer } from '@/components/SettingsDrawer';
import { TopBar } from '@/components/TopBar';
import { ErrorCardsPage } from '@/modules/error-cards/ErrorCardsPage';
import { HandoutsPage } from '@/modules/handouts/HandoutsPage';
import { QuizEntryModal } from '@/modules/quizzes/QuizEntryModal';
import { VocabularyPage } from '@/modules/vocab/VocabularyPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ImportPage } from '@/pages/ImportPage';
import { useStudyStore } from '@/store/useStudyStore';
import { ThemeProvider } from '@/themes/ThemeProvider';

export function App() {
  const { t } = useTranslation();
  const hydrated = useStudyStore((s) => s.hydrated);
  const hydrate = useStudyStore((s) => s.hydrate);
  const activeTab = useStudyStore((s) => s.activeTab);
  const settings = useStudyStore((s) => s.settings);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <ThemeProvider theme={settings.theme} customTokens={settings.customTokens}>
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
        <a href="#main-content" className="sr-only sr-only-focusable">
          {t('app.skipToContent')}
        </a>

        <TopBar />

        <main
          id="main-content"
          tabIndex={-1}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 pb-24 md:pb-8 focus:outline-none"
        >
          {!hydrated ? (
            <div role="status" aria-live="polite" className="py-12 text-center text-sm text-[var(--text-muted)]">
              Loading...
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && <DashboardPage />}
              {activeTab === 'errors' && <ErrorCardsPage />}
              {activeTab === 'handouts' && <HandoutsPage />}
              {activeTab === 'vocab' && <VocabularyPage />}
              {activeTab === 'import' && <ImportPage />}
            </>
          )}
        </main>

        <BottomNav />
        <QuizEntryModal />
        <SettingsDrawer />
      </div>
    </ThemeProvider>
  );
}

export default App;
