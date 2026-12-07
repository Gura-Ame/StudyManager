import type { SupportedLanguage } from '@/core/sync/types';

export function buildLocalizedAiPrompt(language: SupportedLanguage): string {
  switch (language) {
    case 'zh-TW':
      return `請分析我上傳的考卷／錯題筆記照片，整理出所有錯題（若有整份小考成績也請一併填入 quiz 欄位），並嚴格只輸出一個合法的 JSON 物件（不要加上多餘的解釋文字）。

規則：
1. JSON Key 必須完全使用英文欄位名稱，不可更改。
2. 所有文字內容請使用繁體中文，數學／化學／物理公式請使用標準 LaTeX（行內用 $...$，獨立公式用 $$...$$）。
3. 若照片沒有總分資訊，可省略 "quiz" 欄位，只保留 "error_cards"。

請輸出以下格式：
\`\`\`json
{
  "quiz": {
    "title": "微積分第二次小考",
    "subject": "微積分",
    "date": "2026-12-06",
    "score": 78,
    "max_score": 100
  },
  "error_cards": [
    {
      "subject": "微積分",
      "tags": ["分部積分", "期中考"],
      "question_md": "求不定積分 $\\\\int x e^x \\\\, dx$。",
      "answer_md": "令 $u = x, dv = e^x dx$，得 $x e^x - e^x + C$。",
      "mistake_reason": "忘記在分部積分公式 $uv - \\\\int v du$ 中減去後半項的負號。"
    }
  ]
}
\`\`\``;

    case 'ja':
      return `アップロードした試験答案・ノート画像を解析し、間違えた問題を抽出してください（全体の得点情報がある場合は quiz フィールドも含めてください）。出力は有効な JSON オブジェクト1つのみとし、前後に解説文を書かないでください。

ルール：
1. JSON のキー名は必ず英語の指定キーをそのまま使用してください。
2. 値のテキストは日本語で記述し、数式・化学式は標準 LaTeX（インラインは $...$、ブロックは $$...$$）を使ってください。
3. 全体の点数情報がない場合は "quiz" フィールドを省略して "error_cards" のみ出力してください。

出力フォーマット：
\`\`\`json
{
  "quiz": {
    "title": "微積分 第2回小テスト",
    "subject": "微積分",
    "date": "2026-12-06",
    "score": 78,
    "max_score": 100
  },
  "error_cards": [
    {
      "subject": "微積分",
      "tags": ["部分積分", "中間試験"],
      "question_md": "不定積分 $\\\\int x e^x \\\\, dx$ を求めよ。",
      "answer_md": "$u = x, dv = e^x dx$ とおくと、$x e^x - e^x + C$ となる。",
      "mistake_reason": "部分積分の公式 $uv - \\\\int v du$ のマイナス符号を見落とした。"
    }
  ]
}
\`\`\``;

    case 'en':
      return `Analyze the uploaded exam or notebook photos and extract all missed questions (and include the top-level "quiz" object if overall score details are visible). Output strictly one valid JSON object with no extra conversational text.

Rules:
1. Keep all JSON keys in exact English as shown below.
2. Write all values in English, and format math/science formulas with LaTeX ($...$ inline, $$...$$ block).
3. If no quiz score is shown, omit the "quiz" object and output only "error_cards".

Output format:
\`\`\`json
{
  "quiz": {
    "title": "Calculus Quiz #2",
    "subject": "Calculus",
    "date": "2026-12-06",
    "score": 78,
    "max_score": 100
  },
  "error_cards": [
    {
      "subject": "Calculus",
      "tags": ["integration-by-parts", "midterm"],
      "question_md": "Evaluate $\\\\int x e^x \\\\, dx$.",
      "answer_md": "Let $u = x, dv = e^x dx$, giving $x e^x - e^x + C$.",
      "mistake_reason": "Forgot the minus sign in $uv - \\\\int v du$."
    }
  ]
}
\`\`\``;
  }
}
