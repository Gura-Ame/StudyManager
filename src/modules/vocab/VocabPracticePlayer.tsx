import { ArrowLeft, CheckCircle2, Eye, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, DropdownSelect, Input } from '@/components/ui';
import { previewSchedule } from '@/core/fsrs/fsrsEngine';
import type { Rating, SchedulableItem } from '@/core/fsrs/types';
import { useStudyStore } from '@/store/useStudyStore';
import { playVocabAudio, type AccentType } from './audioPlayer';
import {
  extractChineseClozeItems,
  isChineseClozeMatch,
  maskWordInSentence,
  type VocabPayload,
  type VocabPracticeMode,
} from './schema';

interface VocabPracticePlayerProps {
  cardIds: string[];
  initialMode: VocabPracticeMode;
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

export function VocabPracticePlayer({
  cardIds,
  initialMode,
  onExit,
}: VocabPracticePlayerProps) {
  const { t } = useTranslation();
  const items = useStudyStore((s) => s.items);
  const reviewVocabItem = useStudyStore((s) => s.reviewVocabItem);
  const settingsDrawerOpen = useStudyStore((s) => s.settingsDrawerOpen);

  const [mode, setMode] = useState<VocabPracticeMode>(initialMode);
  const [accent, setAccent] = useState<AccentType>('us');
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Dictation & Cloze word input
  const [wordInput, setWordInput] = useState('');
  const [wordChecked, setWordChecked] = useState<'correct' | 'wrong' | null>(null);

  // Notes Chinese Cloze inputs (keyed by cloze item id)
  const [zhInputs, setZhInputs] = useState<Record<string, string>>({});
  const [zhChecked, setZhChecked] = useState(false);

  const wordInputRef = useRef<HTMLInputElement | null>(null);

  const queue = useMemo(() => {
    const map = new Map<string, SchedulableItem<VocabPayload>>();
    for (const item of items) {
      if (item.moduleType === 'vocab_card' && !item.deletedAt) {
        map.set(item.id, item as SchedulableItem<VocabPayload>);
      }
    }
    return cardIds
      .map((id) => map.get(id))
      .filter((c): c is SchedulableItem<VocabPayload> => Boolean(c));
  }, [cardIds, items]);

  const currentCard = queue[index];

  const primarySentence = useMemo(() => {
    if (!currentCard) return null;
    for (const exp of currentCard.payload.explanations) {
      if (exp.sentences.length > 0) return exp.sentences[0];
    }
    return null;
  }, [currentCard]);

  const notesClozeItems = useMemo(() => {
    if (!currentCard) return [];
    return extractChineseClozeItems(currentCard.payload);
  }, [currentCard]);

  const previews = useMemo(() => {
    if (!currentCard || !revealed) return null;
    return previewSchedule(currentCard.fsrs);
  }, [currentCard, revealed]);

  const resetCardState = useCallback(() => {
    setRevealed(false);
    setWordInput('');
    setWordChecked(null);
    setZhInputs({});
    setZhChecked(false);
  }, []);

  const triggerAudio = useCallback(
    (card: SchedulableItem<VocabPayload>, chosenAccent: AccentType) => {
      const urls =
        chosenAccent === 'uk' ? card.payload.audioUrls.uk : card.payload.audioUrls.us;
      void playVocabAudio(card.payload.word, urls, chosenAccent);
    },
    []
  );

  // Auto-play audio in dictation mode & focus spelling input
  useEffect(() => {
    if (!currentCard) return;
    if (mode === 'dictation' && !revealed) {
      triggerAudio(currentCard, accent);
    }
    if ((mode === 'dictation' || mode === 'cloze') && !revealed) {
      window.requestAnimationFrame(() => wordInputRef.current?.focus());
    }
  }, [currentCard, mode, accent, revealed, triggerAudio]);

  const handleRate = useCallback(
    async (rating: Rating) => {
      if (!currentCard) return;
      await reviewVocabItem(currentCard.id, rating);
      resetCardState();
      setIndex((prev) => prev + 1);
    },
    [currentCard, reviewVocabItem, resetCardState]
  );

  const handleCheckWord = () => {
    if (!currentCard) return;
    const isCorrect =
      wordInput.trim().toLowerCase() === currentCard.payload.word.trim().toLowerCase();
    setWordChecked(isCorrect ? 'correct' : 'wrong');
    setRevealed(true);
  };

  const handleCheckZhNotes = () => {
    setZhChecked(true);
    setRevealed(true);
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (settingsDrawerOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      const inInput = tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';

      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return;
      }

      if (!currentCard) return;

      if (!inInput && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        triggerAudio(currentCard, accent);
        return;
      }

      if (!revealed) {
        if (!inInput && mode === 'flashcard' && (e.key === ' ' || e.key === 'Enter')) {
          if (tagName === 'BUTTON') return;
          e.preventDefault();
          setRevealed(true);
        }
        return;
      }

      if (!inInput) {
        const matched = RATINGS.find((r) => r.shortcut === e.key);
        if (matched) {
          e.preventDefault();
          void handleRate(matched.rating);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentCard,
    revealed,
    mode,
    accent,
    handleRate,
    onExit,
    settingsDrawerOpen,
    triggerAudio,
  ]);

  const formatInterval = (minutesDelta: number, scheduledDays: number): string => {
    if (scheduledDays >= 1) return t('fsrs.intervalDays', { count: scheduledDays });
    if (minutesDelta >= 60) return t('fsrs.intervalHours', { count: Math.round(minutesDelta / 60) });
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
          {t('vocab.sessionCompleteTitle')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          {t('vocab.sessionCompleteDesc', { count: queue.length })}
        </p>
        <Button variant="primary" onClick={onExit}>
          {t('vocab.backToList')}
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" aria-keyshortcuts="Escape" onClick={onExit}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('error.exitSession')}
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <DropdownSelect
            ariaLabel={t('vocab.modeLabel')}
            size="sm"
            value={mode}
            onChange={(val) => {
              setMode(val as VocabPracticeMode);
              resetCardState();
            }}
            options={[
              { value: 'dictation', label: t('vocab.modeDictation') },
              { value: 'cloze', label: t('vocab.modeCloze') },
              { value: 'flashcard', label: t('vocab.modeFlashcard') },
              { value: 'notes_cloze', label: t('vocab.modeNotesCloze') },
            ]}
          />

          <div role="status" aria-live="polite">
            <Badge tone="accent">
              {t('error.sessionProgress', { current: index + 1, total: queue.length })}
            </Badge>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={queue.length}
        aria-valuenow={index + (revealed ? 1 : 0)}
        className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden"
      >
        <div
          className="h-full bg-[var(--accent-primary)] transition-all"
          style={{ width: `${Math.round(((index + (revealed ? 0.5 : 0)) / queue.length) * 100)}%` }}
        />
      </div>

      {/* Practice Card */}
      <Card className="p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="accent">{currentCard.payload.deckName}</Badge>
            {currentCard.tags.map((tag) => (
              <Badge key={tag} tone="neutral">
                {tag}
              </Badge>
            ))}
          </div>
          {currentCard.payload.lastReviewedAt && (
            <span className="text-xs text-[var(--text-muted)]">
              {t('vocab.lastReviewed')}:{' '}
              {new Date(currentCard.payload.lastReviewedAt).toLocaleString()}
            </span>
          )}
        </div>

        {/* Audio Pronunciation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={accent === 'us' ? 'primary' : 'secondary'}
            onClick={() => {
              setAccent('us');
              triggerAudio(currentCard, 'us');
            }}
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            US {currentCard.payload.phonetics.us ? `[${currentCard.payload.phonetics.us}]` : ''}
          </Button>
          <Button
            size="sm"
            variant={accent === 'uk' ? 'primary' : 'secondary'}
            onClick={() => {
              setAccent('uk');
              triggerAudio(currentCard, 'uk');
            }}
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            UK {currentCard.payload.phonetics.uk ? `[${currentCard.payload.phonetics.uk}]` : ''}
          </Button>
          <span className="text-xs text-[var(--text-muted)]">{t('vocab.replayHint')}</span>
        </div>

        {/* MODE 1: Audio Dictation */}
        {mode === 'dictation' && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">{t('vocab.dictationPrompt')}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckWord();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <Input
                ref={wordInputRef}
                value={wordInput}
                onChange={(e) => setWordInput(e.target.value)}
                placeholder={t('vocab.typeWordPlaceholder')}
                aria-label={t('vocab.typeWordPlaceholder')}
                disabled={revealed}
                autoComplete="off"
                spellCheck={false}
              />
              {!revealed && (
                <Button type="submit" variant="primary">
                  {t('vocab.checkAnswer')}
                </Button>
              )}
            </form>
            {wordChecked && (
              <div
                role="status"
                aria-live="polite"
                className={`p-3 rounded-[var(--radius-md)] text-sm font-medium ${
                  wordChecked === 'correct'
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)]'
                    : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]'
                }`}
              >
                {wordChecked === 'correct'
                  ? t('vocab.correctWord')
                  : t('vocab.wrongWord', { word: currentCard.payload.word })}
              </div>
            )}
          </div>
        )}

        {/* MODE 2: Sentence Cloze */}
        {mode === 'cloze' && (
          <div className="space-y-4">
            <div className="p-4 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2">
              {primarySentence ? (
                <>
                  <p className="text-base font-medium text-[var(--text-primary)] leading-relaxed">
                    {revealed
                      ? primarySentence.en
                      : maskWordInSentence(primarySentence.en, currentCard.payload.word)}
                  </p>
                  {primarySentence.zh && (
                    <p className="text-xs text-[var(--text-secondary)]">{primarySentence.zh}</p>
                  )}
                </>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">
                  {currentCard.payload.explanations[0]?.translations.join('；')}
                </p>
              )}
              <p className="text-xs font-mono text-[var(--text-muted)]">
                {t('vocab.letterCountHint', { count: currentCard.payload.word.length })}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckWord();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <Input
                ref={wordInputRef}
                value={wordInput}
                onChange={(e) => setWordInput(e.target.value)}
                placeholder={t('vocab.typeWordPlaceholder')}
                aria-label={t('vocab.typeWordPlaceholder')}
                disabled={revealed}
                autoComplete="off"
                spellCheck={false}
              />
              {!revealed && (
                <Button type="submit" variant="primary">
                  {t('vocab.checkAnswer')}
                </Button>
              )}
            </form>

            {wordChecked && (
              <div
                role="status"
                aria-live="polite"
                className={`p-3 rounded-[var(--radius-md)] text-sm font-medium ${
                  wordChecked === 'correct'
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)]'
                    : 'bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)]'
                }`}
              >
                {wordChecked === 'correct'
                  ? t('vocab.correctWord')
                  : t('vocab.wrongWord', { word: currentCard.payload.word })}
              </div>
            )}
          </div>
        )}

        {/* MODE 3 & 4: Flashcard Front */}
        {(mode === 'flashcard' || mode === 'notes_cloze') && (
          <div className="space-y-4">
            <div className="py-4 text-center space-y-2 border-y border-[var(--border-subtle)]">
              <div className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {currentCard.payload.word}
              </div>
              {currentCard.payload.explanations.length > 0 && (
                <div className="flex justify-center gap-1.5">
                  {Array.from(
                    new Set(currentCard.payload.explanations.flatMap((e) => e.wordTypes))
                  ).map((wt) => (
                    <Badge key={wt} tone="neutral">
                      {wt}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            {/* MODE 4: Chinese Notes & Supplement Cloze */}
            {mode === 'notes_cloze' && (
              <div className="space-y-3 p-4 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {t('vocab.notesClozePrompt')}
                </div>

                {notesClozeItems.map((cloze) => {
                  const val = zhInputs[cloze.id] ?? '';
                  const matched = zhChecked && isChineseClozeMatch(val, cloze.answerZh);
                  return (
                    <div key={cloze.id} className="space-y-1.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <label
                          htmlFor={`zh-${cloze.id}`}
                          className="text-xs font-medium text-[var(--text-secondary)] sm:min-w-[14rem]"
                        >
                          {cloze.prefix}
                        </label>
                        <Input
                          id={`zh-${cloze.id}`}
                          value={val}
                          disabled={revealed}
                          onChange={(e) =>
                            setZhInputs((prev) => ({ ...prev, [cloze.id]: e.target.value }))
                          }
                          placeholder={t('vocab.typeChinesePlaceholder')}
                          className="flex-1"
                        />
                      </div>
                      {zhChecked && (
                        <div
                          className={`text-xs px-2.5 py-1 rounded-[var(--radius-sm)] ${
                            matched
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success-fg)]'
                              : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)]'
                          }`}
                        >
                          {matched ? '✓ ' : ''}
                          {cloze.answerZh}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!revealed && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button variant="primary" size="sm" onClick={handleCheckZhNotes}>
                      {t('vocab.checkChinese')}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setRevealed(true)}>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      {t('vocab.showFullDetails')}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {mode === 'flashcard' && !revealed && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  aria-keyshortcuts="Space"
                  onClick={() => setRevealed(true)}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  {t('vocab.showFullDetails')}
                </Button>
                <span className="text-xs text-[var(--text-muted)]">
                  {t('error.keyboardHintReveal')}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Revealed Full Card Details + FSRS Rating Buttons */}
        {revealed && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-5" aria-live="polite">
            <div className="space-y-4">
              {currentCard.payload.explanations.map((exp, idx) => (
                <div key={idx} className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {exp.wordTypes.map((wt) => (
                      <Badge key={wt} tone="accent">
                        {wt}
                      </Badge>
                    ))}
                    <span className="text-base font-semibold text-[var(--text-primary)]">
                      {exp.translations.join('；')}
                    </span>
                  </div>

                  {exp.sentences.length > 0 && (
                    <ul className="space-y-1.5 pl-3 border-l-2 border-[var(--border-strong)] list-none m-0">
                      {exp.sentences.map((pair, sIdx) => (
                        <li key={sIdx} className="text-xs space-y-0.5">
                          <div className="text-[var(--text-primary)] font-medium">{pair.en}</div>
                          {pair.zh && <div className="text-[var(--text-secondary)]">{pair.zh}</div>}
                        </li>
                      ))}
                    </ul>
                  )}

                  {exp.notes.length > 0 && (
                    <div className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)] space-y-1">
                      {exp.notes.map((n, nIdx) => (
                        <div key={nIdx}>{n}</div>
                      ))}
                    </div>
                  )}

                  {(exp.synonyms.length > 0 || exp.antonyms.length > 0 || exp.similars.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {exp.synonyms.map((s) => (
                        <Badge key={`syn-${s}`} tone="success">
                          = {s}
                        </Badge>
                      ))}
                      {exp.antonyms.map((a) => (
                        <Badge key={`ant-${a}`} tone="overdue">
                          ≠ {a}
                        </Badge>
                      ))}
                      {exp.similars.map((m) => (
                        <Badge key={`sim-${m}`} tone="neutral">
                          ≈ {m}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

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
                      className="min-h-[3.5rem] px-3 py-2 rounded-[var(--radius-md)] font-semibold text-sm flex flex-col items-center justify-center gap-0.5 transition-transform active:scale-98 hover:opacity-90 cursor-pointer"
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
