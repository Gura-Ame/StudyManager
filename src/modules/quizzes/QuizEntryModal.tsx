import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal } from '@/components/ui';
import { useStudyStore } from '@/store/useStudyStore';

export function QuizEntryModal() {
  const { t } = useTranslation();
  const open = useStudyStore((s) => s.quizModalOpen);
  const setOpen = useStudyStore((s) => s.setQuizModalOpen);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const addQuiz = useStudyStore((s) => s.addQuiz);

  const uid = useId();
  const [subject, setSubject] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [score, setScore] = useState('85');
  const [maxScore, setMaxScore] = useState('100');

  useEffect(() => {
    if (!open) return;
    setSubject(selectedSubject === 'ALL' ? '' : selectedSubject);
    setTitle('');
    setDate(new Date().toISOString().slice(0, 10));
    setScore('');
    setMaxScore('100');
  }, [open, selectedSubject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numScore = Number(score);
    const numMax = Number(maxScore);
    if (!subject.trim() || !title.trim() || !Number.isFinite(numScore) || !Number.isFinite(numMax) || numMax <= 0) {
      return;
    }

    await addQuiz({
      subject,
      title,
      date,
      score: numScore,
      maxScore: numMax,
    });
    setOpen(false);
  };

  return (
    <Modal open={open} onClose={() => setOpen(false)} title={t('dashboard.addQuiz')}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="space-y-1">
          <label htmlFor={`${uid}-subject`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('quiz.subject')} *
          </label>
          <Input
            id={`${uid}-subject`}
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Calculus"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-title`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('quiz.quizTitle')} *
          </label>
          <Input
            id={`${uid}-title`}
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Quiz #3"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <label htmlFor={`${uid}-score`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('quiz.score')} *
            </label>
            <Input
              id={`${uid}-score`}
              required
              type="number"
              min="0"
              step="0.5"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${uid}-max`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('quiz.maxScore')} *
            </label>
            <Input
              id={`${uid}-max`}
              required
              type="number"
              min="1"
              step="0.5"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${uid}-date`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('quiz.date')} *
            </label>
            <Input
              id={`${uid}-date`}
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('app.cancel')}
          </Button>
          <Button type="submit" variant="primary">
            {t('app.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
