import { BookMarked, Play, Search, Trash2, Upload, Volume2, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, DropdownSelect, Input } from '@/components/ui';
import { getDaysDelta, getRetrievability } from '@/core/fsrs/fsrsEngine';
import type { SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import { playVocabAudio } from './audioPlayer';
import {
  getBuiltInVocabDecks,
  parseVocabDeckJson,
  type VocabPayload,
  type VocabPracticeMode,
} from './schema';
import { VocabPracticePlayer } from './VocabPracticePlayer';

type VocabStatusFilter = 'ALL' | 'DUE' | 'NEW' | 'HIGH_FORGETTING' | 'REVIEWED';

export function VocabularyPage() {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const selectedSubject = useStudyStore((s) => s.selectedSubject);
  const activeVocabSession = useStudyStore((s) => s.activeVocabSession);
  const startVocabSession = useStudyStore((s) => s.startVocabSession);
  const endVocabSession = useStudyStore((s) => s.endVocabSession);
  const importVocabDeck = useStudyStore((s) => s.importVocabDeck);
  const deleteItem = useStudyStore((s) => s.deleteItem);

  const [selectedDeck, setSelectedDeck] = useState<string>('ALL');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<VocabStatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [practiceMode, setPracticeMode] = useState<VocabPracticeMode>('flashcard');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const builtInDecks = useMemo(() => getBuiltInVocabDecks(), []);

  const allVocabCards = useMemo(
    () =>
      items.filter(
        (i): i is SchedulableItem<VocabPayload> =>
          i.moduleType === 'vocab_card' && !i.deletedAt
      ),
    [items]
  );

  const deckNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of allVocabCards) {
      if (c.payload.deckName) set.add(c.payload.deckName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allVocabCards]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of allVocabCards) {
      if (selectedDeck !== 'ALL' && c.payload.deckName !== selectedDeck) continue;
      for (const tag of c.tags) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allVocabCards, selectedDeck]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = new Date();

    return allVocabCards
      .filter((card) => {
        if (selectedSubject !== 'ALL' && card.subject !== selectedSubject) {
          return false;
        }
        if (selectedDeck !== 'ALL' && card.payload.deckName !== selectedDeck) {
          return false;
        }
        if (selectedTags.length > 0) {
          const cardTagSet = new Set(card.tags);
          if (!selectedTags.some((tag) => cardTagSet.has(tag))) {
            return false;
          }
        }
        if (statusFilter === 'DUE') {
          if (getDaysDelta(card.fsrs.due, now) > 0) return false;
        } else if (statusFilter === 'NEW') {
          if (card.fsrs.reps > 0) return false;
        } else if (statusFilter === 'REVIEWED') {
          if (!card.payload.lastReviewedAt && card.fsrs.reps === 0) return false;
        } else if (statusFilter === 'HIGH_FORGETTING') {
          const r = getRetrievability(card.fsrs, now);
          const isHighRisk = (card.fsrs.reps > 0 && r < 0.85) || card.fsrs.lapses > 0;
          if (!isHighRisk) return false;
        }

        if (q) {
          const haystack = [
            card.payload.word,
            card.payload.deckName,
            card.tags.join(' '),
            card.payload.explanations.flatMap((e) => e.translations).join(' '),
            card.payload.explanations.flatMap((e) => e.notes).join(' '),
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due));
  }, [allVocabCards, selectedSubject, selectedDeck, selectedTags, statusFilter, searchQuery]);

  if (activeVocabSession) {
    return (
      <VocabPracticePlayer
        cardIds={activeVocabSession.cardIds}
        initialMode={activeVocabSession.mode}
        onExit={endVocabSession}
      />
    );
  }

  const handleLoadBuiltInDeck = async (deckName: string) => {
    const deck = builtInDecks.find((d) => d.deckName === deckName);
    if (!deck) return;
    const res = await importVocabDeck(deck.cards);
    setImportStatus(
      t('vocab.deckImported', { deck: deckName, count: res.added + res.updated })
    );
  };

  const handleUploadJson = async (file: File) => {
    setImportStatus(null);
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as unknown;
      const deckName = file.name.replace(/\.json$/i, '') || 'custom';
      const parsed = parseVocabDeckJson(raw, deckName);
      const res = await importVocabDeck(parsed);
      setImportStatus(
        t('vocab.deckImported', { deck: deckName, count: res.added + res.updated })
      );
    } catch {
      setImportStatus(t('vocab.deckImportError'));
    }
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const hasActiveFilters =
    selectedDeck !== 'ALL' ||
    selectedTags.length > 0 ||
    statusFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  return (
    <div className="space-y-4">
      {/* Header + Mode + Start Session CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">{t('vocab.title')}</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t('vocab.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DropdownSelect
            ariaLabel={t('vocab.modeLabel')}
            value={practiceMode}
            onChange={(val) => setPracticeMode(val as VocabPracticeMode)}
            options={[
              { value: 'dictation', label: t('vocab.modeDictation') },
              { value: 'cloze', label: t('vocab.modeCloze') },
              { value: 'flashcard', label: t('vocab.modeFlashcard') },
              { value: 'notes_cloze', label: t('vocab.modeNotesCloze') },
            ]}
          />

          <Button
            variant="primary"
            disabled={filteredCards.length === 0}
            onClick={() =>
              startVocabSession(
                filteredCards.map((c) => c.id),
                practiceMode
              )
            }
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {t('vocab.startSession', { count: filteredCards.length })}
          </Button>
        </div>
      </div>

      {/* Built-in Decks from vocabulary/*.json + Custom Upload */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <BookMarked className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            {t('vocab.builtInDecks')}
          </span>
          {builtInDecks.map((deck) => (
            <Button
              key={deck.deckName}
              size="sm"
              variant="secondary"
              onClick={() => void handleLoadBuiltInDeck(deck.deckName)}
            >
              {deck.deckName} ({deck.cardCount})
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUploadJson(file);
              e.target.value = '';
            }}
          />
          <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            {t('vocab.uploadJson')}
          </Button>
        </div>
      </Card>

      {importStatus && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-[var(--radius-md)] bg-[var(--status-success-bg)] text-[var(--status-success-fg)] text-xs font-medium"
        >
          {importStatus}
        </div>
      )}

      {/* Filter Bar */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search
              aria-hidden="true"
              className="h-4 w-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <Input
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('vocab.searchPlaceholder')}
              aria-label={t('vocab.searchPlaceholder')}
            />
          </div>

          <DropdownSelect
            ariaLabel={t('vocab.deckFilter')}
            value={selectedDeck}
            onChange={setSelectedDeck}
            options={[
              { value: 'ALL', label: t('vocab.allDecks') },
              ...deckNames.map((name) => ({ value: name, label: name })),
            ]}
            className="w-full"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('error.statusFilter')}>
            {(
              [
                ['ALL', 'error.statusAll'],
                ['DUE', 'error.statusDue'],
                ['NEW', 'vocab.statusNew'],
                ['HIGH_FORGETTING', 'error.statusHighForgetting'],
                ['REVIEWED', 'vocab.statusReviewed'],
              ] as const
            ).map(([status, labelKey]) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[2.25rem] px-3 py-1 rounded-[var(--radius-full)] text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-transparent'
                      : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t(labelKey)}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSelectedDeck('ALL');
                setSelectedTags([]);
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              {t('error.clearFilters')}
            </button>
          )}
        </div>

        {availableTags.length > 0 && (
          <div
            className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]"
            role="group"
            aria-label={t('error.tags')}
          >
            {availableTags.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[2rem] px-2.5 py-0.5 rounded-[var(--radius-full)] text-xs font-medium border whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--accent-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Vocab Card List */}
      {filteredCards.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--text-secondary)]">
          {allVocabCards.length === 0 ? t('vocab.emptyDeckHint') : t('vocab.noMatches')}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredCards.map((card) => {
            const delta = getDaysDelta(card.fsrs.due);
            const r = Math.round(getRetrievability(card.fsrs) * 100);
            const dueTone = delta < 0 ? 'overdue' : delta === 0 ? 'today' : 'upcoming';
            const dueLabel =
              delta < 0
                ? t('handout.overdueDays', { count: Math.abs(delta) })
                : delta === 0
                  ? t('handout.dueToday')
                  : t('handout.dueInDays', { count: delta });
            const primaryTranslation = card.payload.explanations
              .flatMap((e) => e.translations)
              .slice(0, 3)
              .join('；');

            return (
              <Card
                key={card.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[var(--text-primary)]">
                      {card.payload.word}
                    </span>
                    {card.payload.phonetics.us && (
                      <span className="font-mono text-xs text-[var(--text-secondary)]">
                        US [{card.payload.phonetics.us}]
                      </span>
                    )}
                    <Badge tone="accent">{card.payload.deckName}</Badge>
                    <Badge tone={dueTone}>{dueLabel}</Badge>
                    <Badge tone="neutral">
                      {card.fsrs.reps === 0
                        ? t('fsrs.newCard')
                        : t('dashboard.retrievability', { percent: r })}
                    </Badge>
                  </div>

                  {primaryTranslation && (
                    <div className="text-sm text-[var(--text-secondary)]">
                      {primaryTranslation}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>
                      {t('vocab.lastReviewed')}:{' '}
                      {card.payload.lastReviewedAt
                        ? new Date(card.payload.lastReviewedAt).toLocaleString()
                        : t('vocab.neverReviewed')}
                    </span>
                    {card.tags.map((tag) => (
                      <Badge key={tag} tone="neutral">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Play US pronunciation for ${card.payload.word}`}
                    onClick={() =>
                      void playVocabAudio(card.payload.word, card.payload.audioUrls.us, 'us')
                    }
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    US
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-label={`Play UK pronunciation for ${card.payload.word}`}
                    onClick={() =>
                      void playVocabAudio(card.payload.word, card.payload.audioUrls.uk, 'uk')
                    }
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    UK
                  </Button>
                  <button
                    type="button"
                    aria-label={t('app.delete')}
                    onClick={() => {
                      if (window.confirm(t('app.confirmDelete'))) {
                        void deleteItem(card.id);
                      }
                    }}
                    className="min-h-[2.25rem] min-w-[2.25rem] inline-flex items-center justify-center rounded-[var(--radius-md)] text-[var(--status-danger-fg)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
