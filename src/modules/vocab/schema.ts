import { z } from 'zod';
import type { SchedulableItem } from '@/core/fsrs/types';
import { moduleRegistry } from '@/core/registries/moduleRegistry';

export type VocabPracticeMode = 'dictation' | 'cloze' | 'flashcard' | 'notes_cloze';

export interface VocabSentencePair {
  en: string;
  zh: string;
}

export interface VocabExplanation {
  wordTypes: string[];
  translations: string[];
  sentences: VocabSentencePair[];
  notes: string[];
  synonyms: string[];
  antonyms: string[];
  similars: string[];
}

export interface VocabPayload extends Record<string, unknown> {
  word: string;
  deckName: string;
  sourceId?: number | string;
  phonetics: {
    us?: string;
    uk?: string;
  };
  audioUrls: {
    us: string[];
    uk: string[];
  };
  explanations: VocabExplanation[];
  studentNote?: string;
  lastReviewedAt?: string;
}

export const VocabPayloadSchema = z.object({
  word: z.string().trim().min(1),
  deckName: z.string().trim().min(1),
  sourceId: z.union([z.number(), z.string()]).optional(),
  phonetics: z.object({
    us: z.string().optional(),
    uk: z.string().optional(),
  }),
  audioUrls: z.object({
    us: z.array(z.string()),
    uk: z.array(z.string()),
  }),
  explanations: z.array(
    z.object({
      wordTypes: z.array(z.string()),
      translations: z.array(z.string()),
      sentences: z.array(z.object({ en: z.string(), zh: z.string() })),
      notes: z.array(z.string()),
      synonyms: z.array(z.string()),
      antonyms: z.array(z.string()),
      similars: z.array(z.string()),
    })
  ),
  studentNote: z.string().optional(),
  lastReviewedAt: z.string().optional(),
});

const VocabCardRawSchema = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  word: z.string().trim().min(1),
  tags: z.array(z.string()).optional(),
  student_note: z.string().nullable().optional(),
  phonetics: z
    .object({
      us: z.array(z.object({ phonetic: z.string().optional() })).optional(),
      uk: z.array(z.object({ phonetic: z.string().optional() })).optional(),
    })
    .optional(),
  audio_urls: z
    .object({
      us: z.array(z.object({ audio_url: z.string() })).optional(),
      uk: z.array(z.object({ audio_url: z.string() })).optional(),
    })
    .optional(),
  text_content: z
    .object({
      explanations: z
        .array(
          z.object({
            word_types: z.array(z.string()).optional(),
            translations: z.array(z.string()).optional(),
            sentences: z.array(z.string()).optional(),
            notes: z.array(z.string()).optional(),
            synonyms: z.array(z.string()).optional(),
            antonyms: z.array(z.string()).optional(),
            similars: z.array(z.string()).optional(),
          })
        )
        .optional(),
    })
    .optional(),
});

const VocabDeckRawSchema = z.object({
  cards: z.array(VocabCardRawSchema).min(1),
});

export interface ParsedVocabCardInput {
  id: string;
  subject: string;
  tags: string[];
  payload: VocabPayload;
}

export function parseVocabDeckJson(raw: unknown, deckName: string): ParsedVocabCardInput[] {
  const parsed = VocabDeckRawSchema.parse(raw);

  return parsed.cards.map((card, index) => {
    const rawExps = card.text_content?.explanations ?? [];
    const explanations: VocabExplanation[] = rawExps.map((exp) => {
      const rawSentences = exp.sentences ?? [];
      const sentences: VocabSentencePair[] = [];
      for (let i = 0; i < rawSentences.length; i += 2) {
        const en = rawSentences[i]?.trim() ?? '';
        const zh = rawSentences[i + 1]?.trim() ?? '';
        if (en) {
          sentences.push({ en, zh });
        }
      }
      return {
        wordTypes: exp.word_types ?? [],
        translations: exp.translations ?? [],
        sentences,
        notes: exp.notes ?? [],
        synonyms: exp.synonyms ?? [],
        antonyms: exp.antonyms ?? [],
        similars: exp.similars ?? [],
      };
    });

    const posTags = Array.from(
      new Set(explanations.flatMap((e) => e.wordTypes).filter(Boolean))
    );
    const mergedTags = Array.from(new Set([...(card.tags ?? []), ...posTags]));

    const stableId =
      card.id !== undefined ? `vocab-${deckName}-${card.id}` : `vocab-${deckName}-${index}`;

    return {
      id: stableId,
      subject: deckName,
      tags: mergedTags,
      payload: {
        word: card.word.trim(),
        deckName,
        sourceId: card.id,
        phonetics: {
          us: card.phonetics?.us?.[0]?.phonetic,
          uk: card.phonetics?.uk?.[0]?.phonetic,
        },
        audioUrls: {
          us: (card.audio_urls?.us ?? []).map((a) => a.audio_url).filter(Boolean),
          uk: (card.audio_urls?.uk ?? []).map((a) => a.audio_url).filter(Boolean),
        },
        explanations,
        studentNote: card.student_note ?? undefined,
      },
    };
  });
}

// Automatically discover any vocabulary JSON decks placed in /vocabulary/*.json
const builtInDeckModules = import.meta.glob('/vocabulary/*.json', { eager: true });

export interface BuiltInVocabDeck {
  deckName: string;
  cardCount: number;
  cards: ParsedVocabCardInput[];
}

export function getBuiltInVocabDecks(): BuiltInVocabDeck[] {
  const decks: BuiltInVocabDeck[] = [];
  for (const [path, mod] of Object.entries(builtInDeckModules)) {
    const fileName = path.split('/').pop() ?? 'deck.json';
    const deckName = fileName.replace(/\.json$/i, '');
    const raw = (mod as { default?: unknown }).default ?? mod;
    try {
      const cards = parseVocabDeckJson(raw, deckName);
      decks.push({ deckName, cardCount: cards.length, cards });
    } catch {
      // Ignore malformed JSON files
    }
  }
  return decks.sort((a, b) => a.deckName.localeCompare(b.deckName));
}

export function maskWordInSentence(sentence: string, word: string): string {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return sentence;

  // Match exact word and regular inflections (s, es, ed, ing, ly, er, est, ies, ied)
  const stem = escaped.length > 3 && /[ye]$/.test(escaped) ? escaped.slice(0, -1) : escaped;
  const pattern = new RegExp(`\\b(${escaped}(?:s|es|ed|ing|ly|er|est)?|${stem}(?:ies|ied|ing|ed))\\b`, 'gi');
  const replaced = sentence.replace(pattern, '______');

  if (replaced !== sentence) {
    return replaced;
  }

  // Fallback prefix match for irregular stems
  if (escaped.length >= 4) {
    const prefix = escaped.slice(0, Math.max(3, escaped.length - 2));
    const fallbackRegex = new RegExp(`\\b${prefix}[a-z]*\\b`, 'gi');
    return sentence.replace(fallbackRegex, '______');
  }
  return sentence;
}

export interface NotesClozeItem {
  id: string;
  prefix: string;
  answerZh: string;
  rawLine: string;
}

const TAG_AND_BODY_REGEX = /^(\[[^\]]+\])?\s*(.*)$/;
const BODY_CJK_SPLIT_REGEX = /^(.*?)([\u4e00-\u9fff\u3400-\u4dbf][^\n]*)$/;

function cleanPromptPrefix(prefix: string): string {
  return prefix.trim().replace(/[\s:：-]+$/, '');
}

/**
 * Extracts Chinese meaning blanks from notes, synonyms, antonyms, similars,
 * or falls back to the card's primary Chinese translation if no inline glosses exist.
 */
export function extractChineseClozeItems(payload: VocabPayload): NotesClozeItem[] {
  const results: NotesClozeItem[] = [];

  const tryPush = (id: string, prefixLabel: string, line: string) => {
    const stripped = line.trim();
    // Skip long prose grammar explanations (they start with tag + Chinese sentence)
    if (/^\[(?:文法說明|多個近似字比較說明|補充說明)\]/.test(stripped)) {
      return;
    }

    const tagMatch = stripped.match(TAG_AND_BODY_REGEX);
    if (!tagMatch) return;

    const bracketTag = (tagMatch[1] ?? '').trim();
    const body = (tagMatch[2] ?? '').trim();
    const bodyMatch = body.match(BODY_CJK_SPLIT_REGEX);
    if (!bodyMatch) return;

    const englishPart = cleanPromptPrefix(bodyMatch[1]);
    const answerZh = bodyMatch[2].trim();
    if (!answerZh) return;

    const combinedPrefix = [prefixLabel, bracketTag, englishPart].filter(Boolean).join(' ').trim();
    if (!combinedPrefix) return;

    results.push({ id, prefix: combinedPrefix, answerZh, rawLine: stripped });
  };

  payload.explanations.forEach((exp, eIdx) => {
    exp.notes.forEach((note, nIdx) => {
      tryPush(`note-${eIdx}-${nIdx}`, '', note);
    });
    exp.synonyms.forEach((syn, sIdx) => {
      tryPush(`syn-${eIdx}-${sIdx}`, '[Synonym]', syn);
    });
    exp.antonyms.forEach((ant, aIdx) => {
      tryPush(`ant-${eIdx}-${aIdx}`, '[Antonym]', ant);
    });
    exp.similars.forEach((sim, mIdx) => {
      tryPush(`sim-${eIdx}-${mIdx}`, '[Similar]', sim);
    });
  });

  if (results.length === 0) {
    const primaryTranslations = payload.explanations
      .flatMap((e) => e.translations)
      .filter(Boolean);
    if (primaryTranslations.length > 0) {
      results.push({
        id: 'primary-meaning',
        prefix: `${payload.word} (${payload.explanations[0]?.wordTypes.join('/') || 'vocab'})`,
        answerZh: primaryTranslations.join('；'),
        rawLine: primaryTranslations.join('；'),
      });
    }
  }

  return results;
}

export function normalizeChineseAnswer(input: string): string {
  return input
    .trim()
    .replace(/[\s。，、；：！？「」『』（）()…\.]/g, '')
    .toLowerCase();
}

export function isChineseClozeMatch(userInput: string, expectedZh: string): boolean {
  const normInput = normalizeChineseAnswer(userInput);
  if (!normInput) return false;

  const normExpected = normalizeChineseAnswer(expectedZh);
  if (normInput === normExpected) return true;

  // Accept any individual synonym variant separated by ； , 、 or /
  const variants = expectedZh
    .split(/[；，、;/]+/)
    .map(normalizeChineseAnswer)
    .filter(Boolean);
  return variants.some((v) => v === normInput || (normInput.length >= 2 && v.includes(normInput)));
}

export function registerVocabModule(): void {
  moduleRegistry.register<VocabPayload>({
    type: 'vocab_card',
    titleKey: 'module.vocabCard',
    descriptionKey: 'vocab.title',
    defaultPayload: () => ({
      word: '',
      deckName: 'custom',
      phonetics: {},
      audioUrls: { us: [], uk: [] },
      explanations: [],
    }),
    validatePayload: (raw) => VocabPayloadSchema.parse(raw),
    getDisplayTitle: (item: SchedulableItem<VocabPayload>) => item.payload.word,
    getSearchableText: (item: SchedulableItem<VocabPayload>) =>
      [
        item.subject,
        item.tags.join(' '),
        item.payload.word,
        item.payload.explanations.flatMap((e) => e.translations).join(' '),
        item.payload.explanations.flatMap((e) => e.notes).join(' '),
      ]
        .join(' ')
        .toLowerCase(),
  });
}
