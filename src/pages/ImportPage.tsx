import { Copy, Check, AlertCircle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Textarea } from '@/components/ui';
import { buildLocalizedAiPrompt } from '@/locales/aiPrompts';
import { ErrorCardFormModal } from '@/modules/error-cards/ErrorCardFormModal';
import { parseAndValidateAiJson, type JsonValidationIssue } from '@/modules/error-cards/schema';
import { HandoutFormModal } from '@/modules/handouts/HandoutFormModal';
import { useStudyStore } from '@/store/useStudyStore';

export function ImportPage() {
  const { t } = useTranslation();
  const settings = useStudyStore((s) => s.settings);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const quizzes = useStudyStore((s) => s.quizzes);
  const batchImportAiPayload = useStudyStore((s) => s.batchImportAiPayload);
  const deleteQuiz = useStudyStore((s) => s.deleteQuiz);
  const setQuizModalOpen = useStudyStore((s) => s.setQuizModalOpen);

  const [copied, setCopied] = useState(false);
  const [rawJson, setRawJson] = useState('');
  const [issues, setIssues] = useState<JsonValidationIssue[]>([]);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [handoutModalOpen, setHandoutModalOpen] = useState(false);

  const promptText = useMemo(
    () => buildLocalizedAiPrompt(settings.language),
    [settings.language]
  );

  const activeQuizzes = useMemo(
    () =>
      quizzes
        .filter(
          (q) => !q.deletedAt && (selectedSubject === 'ALL' || q.subject === selectedSubject)
        )
        .slice(0, 10),
    [quizzes, selectedSubject]
  );

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(promptText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleImportJson = async () => {
    setIssues([]);
    setSuccessBanner(null);

    const parsed = parseAndValidateAiJson(rawJson);
    if (!parsed.ok) {
      setIssues(parsed.issues);
      return;
    }

    const result = await batchImportAiPayload(parsed.data);
    setRawJson('');
    setSuccessBanner(
      t('import.importSuccess', {
        cards: result.importedCardsCount,
        quizText: result.importedQuiz ? t('import.withQuizSuffix') : '',
      })
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('import.title')}</h1>
      </div>

      {/* Quick Manual Entry Actions */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {t('import.manualActionsTitle')}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={() => setQuizModalOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('import.manualQuizBtn')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setErrorModalOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('import.manualErrorBtn')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setHandoutModalOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('import.manualHandoutBtn')}
          </Button>
        </div>
      </Card>

      {/* Step 1: Localized AI Prompt Copy Box */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('import.aiPromptTitle')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {t('import.aiPromptDesc')}
            </p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void handleCopyPrompt()}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t('import.copied') : t('import.copyPrompt')}
          </Button>
        </div>

        <pre className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] overflow-x-auto max-h-56 whitespace-pre-wrap">
          {promptText}
        </pre>
      </Card>

      {/* Step 2: AI JSON Paste & Zod Sanitizer */}
      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          {t('import.jsonPasteTitle')}
        </h2>

        <Textarea
          rows={8}
          className="font-mono text-xs"
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder={t('import.jsonPlaceholder')}
        />

        {issues.length > 0 && (
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="h-4 w-4" />
              <span>{t('import.validationErrorTitle')}</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 font-mono">
              {issues.map((issue, i) => (
                <li key={`${issue.path}-${i}`}>
                  <strong>{issue.path}</strong>: {issue.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {successBanner && (
          <div className="p-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)] text-xs flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successBanner}</span>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            variant="primary"
            disabled={!rawJson.trim()}
            onClick={() => void handleImportJson()}
          >
            {t('import.validateAndImport')}
          </Button>
        </div>
      </Card>

      {/* Recent Quiz Records */}
      {activeQuizzes.length > 0 && (
        <Card className="p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            {t('quiz.recentQuizzes')}
          </h2>
          <div className="space-y-2">
            {activeQuizzes.map((quiz) => (
              <div
                key={quiz.id}
                className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Badge tone="accent">{quiz.subject}</Badge>
                  <span className="font-medium text-[var(--text-primary)] truncate">
                    {quiz.title}
                  </span>
                  <span className="font-mono text-[var(--text-secondary)]">
                    {quiz.score}/{quiz.maxScore}
                  </span>
                  <span className="text-[var(--text-muted)]">{quiz.date}</span>
                  {quiz.linkedErrorCardIds.length > 0 && (
                    <Badge tone="neutral">
                      {t('quiz.linkedErrors', { count: quiz.linkedErrorCardIds.length })}
                    </Badge>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={t('app.delete')}
                  onClick={() => {
                    if (window.confirm(t('app.confirmDelete'))) {
                      void deleteQuiz(quiz.id);
                    }
                  }}
                  className="min-h-8 min-w-8 inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <ErrorCardFormModal
        open={errorModalOpen}
        onClose={() => setErrorModalOpen(false)}
        defaultSubject={selectedSubject}
      />
      <HandoutFormModal
        open={handoutModalOpen}
        onClose={() => setHandoutModalOpen(false)}
        defaultSubject={selectedSubject}
      />
    </div>
  );
}
