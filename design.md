# DESIGN.md — Modular FSRS Study & Error-Log Workspace

## 1. Architectural Vision & Core Principles
A **0-budget, static SPA** hosted on GitHub Pages following a **BYO-AI (Bring Your Own AI)** and **BYO-Storage (Google Drive AppData)** architecture.

### Non-Negotiable Engineering Principles
1. **Strict Decoupling via Registries**: Core engines (`fsrsEngine`, `syncEngine`, `themeEngine`) MUST NOT depend on concrete feature UIs. New learning types (e.g., future `vocab_card`) and new homepage widgets MUST register via declarative interfaces without modifying core engine code.
2. **Local-First & Safe Sync**: All writes hit `IndexedDB` immediately (< 10ms). Google Drive acts as an asynchronous background backup/sync target.
3. **Interaction Separation**:
   - **Error Cards (`error_card`)**: Searchable/filterable list (by Subject & Tags) that launches a scoped **Anki-style Flashcard Session**.
   - **Handout Reminders (`handout_reminder`)**: **NOT flashcards.** Rendered strictly as a lightweight countdown reminder list showing due status and remaining/overdue days (`還有 X 天` / `已逾期 X 天`) with one-tap review logging.
   - **Quiz Records (`quiz_record`)**: Supports both batch ingestion from AI-scanned exam JSON and standalone manual score entry.

---

## 2. Tech Stack & Directory Structure

- **Build & Core**: Vite + React 19 + TypeScript (Strict Mode)
- **Styling & UI**: Tailwind CSS v4 + `shadcn/ui` (Primitives only; styled via semantic CSS variables)
- **Math & Markdown**: `react-markdown` + `remark-math` + `rehype-katex` + `katex`
- **Scheduling**: `ts-fsrs` (v6+)
- **State & Persistence**: `Zustand` (UI/Session state) + `idb-keyval` (IndexedDB storage)
- **Validation**: `Zod` (Sanitizing & validating external AI JSON outputs)
- **i18n**: `react-i18next` + `i18next-browser-languagedetector` (`zh-TW`, `ja`, `en`)
- **Cloud Auth & Storage**: Google Identity Services (GIS) + Google Drive REST API v3 (`drive.appdata` scope)

```text
src/
├── core/                        # Zero-UI, pure domain logic & contracts
│   ├── fsrs/
│   │   ├── fsrsEngine.ts        # Pure wrapper around ts-fsrs (retrievability, scheduling, exam boost)
│   │   └── types.ts             # FSRSState, Rating, SchedulableBase interfaces
│   ├── registries/
│   │   ├── moduleRegistry.ts    # Registers learning item types (error_card, handout_reminder, future vocab)
│   │   ├── widgetRegistry.ts    # Registers pluggable homepage dashboard cards
│   │   └── themeRegistry.ts     # Registers CSS variable theme presets & custom user tokens
│   └── sync/
│       ├── storageAdapter.ts    # IStorageAdapter interface
│       ├── indexedDbAdapter.ts  # Local primary persistence
│       ├── gdriveAdapter.ts     # Google Drive appDataFolder REST client
│       └── syncManager.ts       # Debounced background sync & dirty-state tracker
├── modules/                     # Self-contained feature plugins
│   ├── error-cards/             # Schema, Zod parser, Search/Filter list, Scoped Flashcard Player
│   ├── handouts/                # Schema, Countdown Reminder List, Quick-Log form
│   ├── quizzes/                 # Schema, Manual Score Modal, Distribution helpers
│   └── _template/               # Blueprint for future modules (e.g., vocab-cards)
├── widgets/                     # Pluggable Homepage Dashboard Cards
│   ├── HighForgettingWidget.tsx # Lowest current retrievability (R) error cards
│   ├── StaleHandoutsWidget.tsx  # Most overdue / longest-unreviewed handout pages
│   └── QuizScoreWidget.tsx      # Score distribution & trend across subjects
├── themes/                      # Abstracted inner CSS & element color tokens
│   ├── base.css                 # Structural tokens (spacing, radius, z-index, typography)
│   ├── presets.css              # [data-theme="academic-light" | "warm-paper" | "midnight-focus"]
│   └── ThemeProvider.tsx        # Applies theme attributes & user custom token overrides
├── locales/                     # Flat-key i18n JSONs + localized AI Prompt templates
│   ├── zh-TW/
│   ├── ja/
│   └── en/
└── components/                  # Shared layout shells (Navbar, BottomNav, SyncPill, MarkdownMath)
```

---

## 3. Theme & Styling Abstraction (`Theme Engine`)

All component styles MUST reference semantic CSS custom properties rather than hardcoded Tailwind palette colors. This allows instant theme switching and user-defined themes without touching component JSX.

### Semantic Token Contract (`src/themes/base.css` & `presets.css`)
```css
:root, [data-theme="academic-light"] {
  /* Surface & Container Layers */
  --bg-canvas: #f8fafc;
  --bg-surface: #ffffff;
  --bg-elevated: #f1f5f9;
  --border-subtle: #e2e8f0;
  --border-strong: #cbd5e1;

  /* Typography */
  --text-primary: #0f172a;
  --text-secondary: #475569;
  --text-muted: #94a3b8;

  /* Brand & Interactive Elements */
  --accent-primary: #4f46e5;
  --accent-primary-fg: #ffffff;
  --accent-subtle: rgba(79, 70, 229, 0.10);

  /* FSRS Rating Semantic Tokens */
  --fsrs-again-bg: rgba(239, 68, 68, 0.12);
  --fsrs-again-fg: #dc2626;
  --fsrs-hard-bg: rgba(245, 158, 11, 0.12);
  --fsrs-hard-fg: #d97706;
  --fsrs-good-bg: rgba(16, 185, 129, 0.12);
  --fsrs-good-fg: #059669;
  --fsrs-easy-bg: rgba(14, 165, 233, 0.12);
  --fsrs-easy-fg: #0284c7;

  /* Reminder Countdown Urgency Tokens */
  --urgency-overdue-bg: rgba(239, 68, 68, 0.12);
  --urgency-overdue-fg: #dc2626;
  --urgency-today-bg: rgba(245, 158, 11, 0.12);
  --urgency-today-fg: #d97706;
  --urgency-upcoming-bg: rgba(100, 116, 139, 0.10);
  --urgency-upcoming-fg: #475569;
}
```
- **Built-in Presets**:
  - `academic-light`: Clean Notion/Linear style.
  - `warm-paper`: Rewritten per `CLAUDE-CODE-DESIGN.md` (Parchment `#f5f4ed`, Ivory `#faf9f5`, Warm Sand `#e8e6dc`, Anthropic Near Black `#141413`, Olive Gray `#5e5d59`, Terracotta `#b84e2c` / `#c96442`, Focus Blue `#3898ec`, warm ring shadows).
  - `midnight-focus`: Low-glare dark slate.
- **Typography & Sizing Rules**:
  - Unified `--font-sans` (`Noto Sans TC`, `Noto Sans JP`, `Inter`, system sans) across all headings, UI labels, buttons, and form controls (`font-family: inherit` on inputs/selects/buttons); `--font-mono` strictly for code, JSON, page ranges, and phonetics.
  - Use relative units (`rem` / `em` / `%`) for layout spacing, typography, and breakpoints — NEVER hardcode `px` for UI dimensions, preventing multi-language wrapping or clipping.
  - Use custom accessible `DropdownSelect` components (with `role="listbox"`, keyboard arrow navigation, and semantic theme tokens) rather than unstyled native `<select>` popups.
- **Custom User Theme Override**: `ThemeProvider` reads an optional `customTokens: Record<string, string>` from user settings and injects them inline on `document.documentElement`, enabling live color customization.

---

## 4. Core Domain & Plugin Abstraction

### A. Pure FSRS Engine (`src/core/fsrs/fsrsEngine.ts`)
- Wraps `ts-fsrs` completely. No React imports allowed inside `src/core/`.
- Exposes pure functions:
  - `createInitialFSRSState(now?: Date): FSRSState`
  - `scheduleNext(state: FSRSState, rating: Rating, examDate?: string): FSRSState` (automatically increases `request_retention` from `0.90` up to `0.95` as `examDate` approaches within 14 days).
  - `getRetrievability(state: FSRSState, now?: Date): number` (returns `0.0`–`1.0` for sorting high-forgetting items).
  - `getDaysDelta(dueIso: string, now?: Date): number` (negative = overdue days, `0` = due today, positive = days remaining).

### B. Module Registry (`src/core/registries/moduleRegistry.ts`)
Every learnable/schedulable item extends `SchedulableBase`:
```ts
export interface SchedulableBase {
  id: string;
  moduleType: string;          // 'error_card' | 'handout_reminder' | future 'vocab_card'
  subject: string;             // e.g., "Calculus", "Organic Chemistry"
  tags: string[];              // e.g., ["integration", "midterm-1"]
  fsrs: FSRSState;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;          // Soft-delete tombstone for safe multi-device Drive sync
}
```

#### Module 1: `error_card` (Search/Filter -> Scoped Flashcard Session)
- **Payload**: `{ questionMd: string; answerMd: string; mistakeReason: string; sourceQuizId?: string }`
- **Mandatory Two-Step UX**:
  1. **Filter & Browse View**: Filter bar supporting **Subject dropdown**, **Multi-select Tag chips**, **Status filter** (`All` / `Due Today` / `High Forgetting`), and keyword search. Displays matching items in a compact scannable list with a prominent sticky/header CTA: **`Start Flashcard Session (N cards)`**.
  2. **Scoped Flashcard Player**: Operates strictly on the filtered queue.
     - *Front*: Subject badge, Tags, `questionMd` (rendered with KaTeX).
     - *Back*: `answerMd` + highlighted callout box for `mistakeReason` + 4 FSRS rating buttons (`Again`, `Hard`, `Good`, `Easy`) displaying next scheduled interval preview.

#### Module 2: `handout_reminder` (Non-Flashcard Countdown Tracker)
- **Payload**: `{ handoutTitle: string; pageRange: string; note?: string; examDate?: string }`
- **Mandatory UX (NO Flashcards)**:
  - Rendered as a clean **Reminder List** sorted by `fsrs.due` ascending.
  - Each row displays:
    - **Countdown Badge** using `--urgency-*` tokens: e.g., `已逾期 2 天` (Overdue 2d), `今天複習` (Due Today), or `還有 4 天` (In 4 days).
    - Subject tag + Handout title + Monospace page range (`p.42–48`).
    - Direct inline action button: **`Mark Reviewed`** (opens a lightweight 1-click recall selector `Easy / Good / Hard` or defaults to `Good` so FSRS computes the next reminder date without flipping a card).

#### Module 3: `vocab_card` (JSON Vocabulary & 4-Mode Practice)
- **Data Source**: Imports vocabulary deck JSONs from `vocabulary/*.json` (e.g., `vocabulary/unit11.json`) or manual file/JSON import into `vocab_card` items (`moduleType: 'vocab_card'`).
- **Payload**: `{ word: string; deckName: string; phonetics: { us?: string; uk?: string }; audioUrls: { us?: string[]; uk?: string[] }; explanations: VocabExplanation[]; studentNote?: string; lastReviewedAt?: string }`.
- **Mandatory Two-Step UX**:
  1. **Filter & Browse View**: Filter by Deck/Unit, Part-of-Speech / Tags, Status (`All` / `Due Today` / `New` / `High Forgetting` / `Reviewed`), and keyword search. Each row displays US/UK audio buttons and the word's **`lastReviewedAt`** timestamp (`上次複習時間` / `Last reviewed`).
  2. **4-Mode Scoped Practice Player**:
     - **Audio Dictation (`dictation`)**: Plays US or UK pronunciation audio (with Web Speech API fallback) and prompts user to spell the English word.
     - **Sentence Cloze (`cloze`)**: Masks the target word inside a real example sentence (with Chinese translation hint) and prompts user to type the word.
     - **Classic Flashcard (`flashcard`)**: Front shows word + phonetics + US/UK audio; back shows translations, sentences, notes, synonyms/antonyms + 4 FSRS ratings.
     - **Flashcard + Chinese Notes Cloze (`notes_cloze`)**: Shows flashcard + interactive fill-in-the-blank for the Chinese meanings inside notes, phrases, derivatives, synonyms, and antonyms (user only enters Chinese).
  - Every rating updates both `fsrs` schedule and `payload.lastReviewedAt`.

### C. Quiz Score Module (`quiz_record`)
- **Schema**: `{ id: string; title: string; subject: string; date: string; score: number; maxScore: number; linkedErrorCardIds: string[] }`
- **Dual Input Paths**:
  1. **AI JSON Batch Import**: External AI JSON supports an optional top-level `quiz` object alongside `error_cards[]`, importing the exam score and linking all scanned error cards in one paste.
  2. **Quick Manual Entry**: Lightweight modal accessible from the Quiz widget or Import tab (`Subject`, `Quiz Title`, `Score / Max Score`, `Date`).

---

## 5. Extensible Homepage Dashboard (`WidgetRegistry`)

The homepage (`DashboardPage.tsx`) is a pure layout grid rendering active widgets from `DashboardWidgetRegistry` based on user configuration (`dashboardLayout: string[]`).

```ts
export interface IDashboardWidget {
  id: string;
  titleKey: string;
  defaultSpan: 'half' | 'full';
  component: React.ComponentType<{ selectedSubject: string | 'ALL' }>;
}
```

### Initial Registered Widgets
1. **`high-forgetting-errors` (高遺忘率題目)**: Queries `error_card` items sorted by lowest current `getRetrievability(fsrs)` (and highest `lapses`), showing top 5 vulnerable questions with a 1-click **"Practice These Now"** button.
2. **`stale-handouts` (最久沒看的講義頁數)**: Queries `handout_reminder` items sorted by oldest `last_review` / most overdue `due` date, showing exact elapsed days (`已 12 天未看` / `還有 1 天到期`) and inline check-off.
3. **`quiz-distribution` (小考成績分布)**: Visualizes percentage scores (`score / maxScore`) over time and score bucket distribution (`<60%`, `60-79%`, `80-89%`, `90-100%`), reactive to the global Subject filter.

---

## 6. Storage, Sync & AI JSON Ingestion Pipeline

### A. Local-First Sync State Machine (`syncManager.ts`)
- **OAuth Scope**: `https://www.googleapis.com/auth/drive.appdata` (non-sensitive hidden app folder; avoids Google security verification fees).
- **State Machine**: `IDLE` -> `DIRTY` (on study data mutation) -> `SYNCING` (after 3s debounce or 3-min interval) -> `SYNCED` (or `SYNC_ERROR`).
- **Local UI Preference Isolation**: Switching UI language (`zh-TW` / `ja` / `en`) or theme preset persists immediately to `IndexedDB` / `localStorage` without flipping `syncStatus` to `DIRTY` (`未同步`).
- **Session Persistence (Cookie + Storage)**: Google OAuth access token, expiry, and user profile persist across page refreshes via `studymanager_auth` cookie + `localStorage` with silent GIS token refresh (`hint`) when expired.
- **Safe Clear All Data**: Workspace reset marks active records with `deletedAt` tombstones so multi-device Drive sync cleanly propagates deletions.
- **Startup Merge**: On app load (if signed in), fetch `study_backup.json` from `appDataFolder`. Compare `updatedAt` timestamps and merge records by `id` using `record.updatedAt` (respecting `deletedAt` tombstones).
- **Tab Close Guard**: Attach `window.addEventListener('beforeunload', ...)` **ONLY when `syncStatus === 'DIRTY' || syncStatus === 'SYNCING'`**. When `SYNCED`, allow instant tab closure with zero friction.
- **Manual Escape Hatch**: Settings drawer includes **Export Full JSON** and **Import Backup JSON** for offline portability.

### B. AI JSON Ingestion & Prompt Builder
- **Sanitizer Pipeline**:
  1. Strip markdown code fences (` ```json ... ``` `) and leading/trailing conversational text.
  2. Parse JSON and validate via `Zod` (`ImportPayloadSchema`).
  3. On validation error, highlight exact missing/invalid fields so the user can fix or re-paste without crashing.
- **Localized AI Prompt Copy Box**:
  - Generates a copyable prompt in the active UI language (`zh-TW`, `ja`, or `en`) instructing external AI tools (ChatGPT, Gemini, Claude) to analyze uploaded exam/notebook photos and output strict JSON with English keys (`quiz`, `error_cards[].question_md`, `answer_md`, `mistake_reason`, `subject`, `tags`) and values written in the user's chosen language using LaTeX (`$...$`) for formulas.

---

## 7. Internationalization (`i18n`) Specification

- **Supported Locales**: `zh-TW` (Default), `ja`, `en`.
- **Namespace Structure**: Keep JSON keys flat (max 2 levels deep, e.g., `nav.dashboard`, `handout.dueInDays`, `error.startFilteredSession`) to prevent missing-key drift.
- **Pluralization & Countdown Formatting**: Use `i18next` interpolation for countdown strings across all 3 languages:
  - `zh-TW`: `還有 {{count}} 天` / `今天到期` / `已逾期 {{count}} 天`
  - `ja`: `あと {{count}} 日` / `今日が期限` / `{{count}} 日超過`
  - `en`: `In {{count}} days` / `Due today` / `Overdue by {{count}}d`

---

## 8. Responsive Layout & Navigation Blueprint

- **Top Utility Bar (Sticky `min-h-[3.5rem]`)**:
  - Left: App Brand + **Global Subject Filter** (`All Subjects` or specific subject — filters Dashboard widgets, Error list, and Handout list simultaneously).
  - Right: **Sync Status Pill** (`Synced` / `Unsaved` / `Offline`), **Theme Switcher**, **Language Switcher (`繁 / 日 / EN`)**, **Google Account Avatar**.
- **Navigation (Anti-Wrap & Keyboard Accessible)**:
  - **Desktop (`>= 768px`)**: Integrated `whitespace-nowrap` horizontal tabs in Top Bar (`Dashboard`, `Error Cards`, `Handouts`, `Vocabulary`, `Import & Log`) with `role="tablist"` and Left/Right arrow navigation.
  - **Mobile (`< 768px`)**: Fixed Bottom Navigation Bar (`min-h-[4rem]`) with thumb-friendly tabs (`min-h-[2.75rem]`).
- **Container Width**: `max-w-6xl mx-auto px-4 py-6` (with `pb-24 md:pb-8` bottom padding for mobile nav clearance).
- **Accessibility (WCAG AA)**: Focus-visible rings (`--focus-ring`), modal/drawer focus traps (`Escape` to close, focus restoration), skip-to-content link, baseline-aligned form grids, and `aria-pressed` / `aria-live` semantics.

---

## 9. Strict Coding Guardrails for AI Agents

1. **NEVER** turn `handout_reminder` into a flip flashcard; keep it as a scannable countdown reminder list.
2. **NEVER** launch an error-card or vocab flashcard session without passing through or respecting the Subject/Tag filter scope.
3. **NEVER** hardcode hex/RGB colors in components; use `var(--token-name)` or semantic Tailwind classes mapped to CSS variables.
4. **NEVER** use hardcoded `px` values for UI layout or typography; use `rem` / `em` / `%` and `whitespace-nowrap` on nav tabs to prevent multi-language wrapping.
5. **NEVER** mark cloud sync `DIRTY` on pure local UI preference changes (language/theme switching).
6. **NEVER** import React, Zustand, or Drive API code inside `src/core/fsrs/`.
7. **NEVER** call Google Drive API directly inside `beforeunload`; rely solely on `IndexedDB` immediate writes + `isDirty` unload warning.
8. **ALWAYS** render math formulas through a unified `<MarkdownMath content={...} />` wrapper configured with `KaTeX`.
9. **ALWAYS** wrap user-facing strings in `t('namespace.key')` across `zh-TW`, `ja`, and `en`.