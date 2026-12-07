import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownMath } from '@/components/MarkdownMath';
import { Button, Input, Modal, Textarea } from '@/components/ui';
import type { SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import type { ErrorCardPayload } from './schema';

interface ErrorCardFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem?: SchedulableItem<ErrorCardPayload> | null;
  defaultSubject?: string;
}

export function ErrorCardFormModal({
  open,
  onClose,
  editingItem,
  defaultSubject = '',
}: ErrorCardFormModalProps) {
  const { t } = useTranslation();
  const addItem = useStudyStore((s) => s.addItem);
  const updateItem = useStudyStore((s) => s.updateItem);

  const uid = useId();
  const [subject, setSubject] = useState(defaultSubject);
  const [tagsRaw, setTagsRaw] = useState('');
  const [questionMd, setQuestionMd] = useState('');
  const [answerMd, setAnswerMd] = useState('');
  const [mistakeReason, setMistakeReason] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setSubject(editingItem.subject);
      setTagsRaw(editingItem.tags.join(', '));
      setQuestionMd(editingItem.payload.questionMd);
      setAnswerMd(editingItem.payload.answerMd);
      setMistakeReason(editingItem.payload.mistakeReason);
    } else {
      setSubject(defaultSubject === 'ALL' ? '' : defaultSubject);
      setTagsRaw('');
      setQuestionMd('');
      setAnswerMd('');
      setMistakeReason('');
    }
  }, [open, editingItem, defaultSubject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !questionMd.trim() || !answerMd.trim() || !mistakeReason.trim()) {
      return;
    }

    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: ErrorCardPayload = {
      questionMd: questionMd.trim(),
      answerMd: answerMd.trim(),
      mistakeReason: mistakeReason.trim(),
      sourceQuizId: editingItem?.payload.sourceQuizId,
    };

    if (editingItem) {
      await updateItem(editingItem.id, { subject, tags, payload });
    } else {
      await addItem({
        moduleType: 'error_card',
        subject,
        tags,
        payload,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? t('error.editError') : t('error.addError')}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor={`${uid}-subject`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('error.subject')} *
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
            <label htmlFor={`${uid}-tags`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('error.tags')}
            </label>
            <Input
              id={`${uid}-tags`}
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="integration, midterm-1"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-question`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('error.question')} *
          </label>
          <Textarea
            id={`${uid}-question`}
            required
            rows={3}
            value={questionMd}
            onChange={(e) => setQuestionMd(e.target.value)}
            placeholder="Evaluate $\int x e^x dx$"
          />
          {questionMd.trim() && (
            <div className="p-2.5 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
              <MarkdownMath content={questionMd} />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-answer`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('error.answer')} *
          </label>
          <Textarea
            id={`${uid}-answer`}
            required
            rows={3}
            value={answerMd}
            onChange={(e) => setAnswerMd(e.target.value)}
            placeholder="$x e^x - e^x + C$"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-reason`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('error.mistakeReason')} *
          </label>
          <Textarea
            id={`${uid}-reason`}
            required
            rows={2}
            value={mistakeReason}
            onChange={(e) => setMistakeReason(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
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
