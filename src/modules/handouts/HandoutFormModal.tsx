import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Modal, Textarea } from '@/components/ui';
import type { SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import type { HandoutPayload } from './schema';

interface HandoutFormModalProps {
  open: boolean;
  onClose: () => void;
  editingItem?: SchedulableItem<HandoutPayload> | null;
  defaultSubject?: string;
}

export function HandoutFormModal({
  open,
  onClose,
  editingItem,
  defaultSubject = '',
}: HandoutFormModalProps) {
  const { t } = useTranslation();
  const addItem = useStudyStore((s) => s.addItem);
  const updateItem = useStudyStore((s) => s.updateItem);

  const uid = useId();
  const [subject, setSubject] = useState(defaultSubject);
  const [handoutTitle, setHandoutTitle] = useState('');
  const [pageRange, setPageRange] = useState('');
  const [note, setNote] = useState('');
  const [examDate, setExamDate] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setSubject(editingItem.subject);
      setHandoutTitle(editingItem.payload.handoutTitle);
      setPageRange(editingItem.payload.pageRange);
      setNote(editingItem.payload.note ?? '');
      setExamDate(editingItem.payload.examDate ?? '');
      setTagsRaw(editingItem.tags.join(', '));
    } else {
      setSubject(defaultSubject === 'ALL' ? '' : defaultSubject);
      setHandoutTitle('');
      setPageRange('');
      setNote('');
      setExamDate('');
      setTagsRaw('');
    }
  }, [open, editingItem, defaultSubject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !handoutTitle.trim() || !pageRange.trim()) return;

    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: HandoutPayload = {
      handoutTitle: handoutTitle.trim(),
      pageRange: pageRange.trim(),
      note: note.trim() || undefined,
      examDate: examDate.trim() || undefined,
    };

    if (editingItem) {
      await updateItem(editingItem.id, { subject, tags, payload });
    } else {
      await addItem({
        moduleType: 'handout_reminder',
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
      title={editingItem ? t('handout.editHandout') : t('handout.addHandout')}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor={`${uid}-subject`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('handout.subject')} *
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
            <label htmlFor={`${uid}-pages`} className="text-xs font-medium text-[var(--text-secondary)]">
              {t('handout.pageRange')} *
            </label>
            <Input
              id={`${uid}-pages`}
              required
              className="font-mono"
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              placeholder="p.42–48"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-title`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('handout.handoutTitle')} *
          </label>
          <Input
            id={`${uid}-title`}
            required
            value={handoutTitle}
            onChange={(e) => setHandoutTitle(e.target.value)}
            placeholder="Ch.5 Taylor Series & Convergence"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <div className="space-y-1">
            <label htmlFor={`${uid}-exam`} className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('handout.examDate')}
            </label>
            <Input
              id={`${uid}-exam`}
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
            <p className="text-xs text-[var(--text-muted)]">{t('handout.examDateHint')}</p>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${uid}-tags`} className="block text-xs font-medium text-[var(--text-secondary)]">
              {t('handout.tags')}
            </label>
            <Input
              id={`${uid}-tags`}
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="lecture-5, midterm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor={`${uid}-note`} className="text-xs font-medium text-[var(--text-secondary)]">
            {t('handout.note')}
          </label>
          <Textarea
            id={`${uid}-note`}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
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
