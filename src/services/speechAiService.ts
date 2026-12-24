/**
 * Decoupled Speech & AI Service Layer
 * - Stage 1 (Active - 100% Free): Uses browser Web Speech API (SpeechSynthesis + SpeechRecognition)
 * - Stage 2 (Plug-and-play Upgrade): AI Provider interface ready to connect Gemini API / Edge Function
 *   for natural conversational roleplay & phoneme-level pronunciation coaching without touching UI code.
 */

export interface WordComparison {
  word: string;
  matched: boolean;
}

export interface PronunciationResult {
  transcript: string;
  score: number; // 0..100
  wordBreakdown: WordComparison[];
  feedbackVi: string;
  engine: 'web-speech-free' | 'gemini-ai';
}

export type EngineMode = 'web-speech-free' | 'gemini-ai';

let currentEngineMode: EngineMode = 'web-speech-free';

export function getSpeechEngineMode(): EngineMode {
  return currentEngineMode;
}

export function setSpeechEngineMode(mode: EngineMode) {
  currentEngineMode = mode;
}

function pickBestEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  // Prefer clear British or American natural voices suitable for Global Success textbook
  const preferredKeywords = [
    'Google UK English Female',
    'Google US English',
    'Microsoft Sonia',
    'Microsoft Libby',
    'Microsoft Aria',
    'Samantha',
    'Daniel',
  ];

  for (const kw of preferredKeywords) {
    const found = voices.find((v) => v.name.includes(kw));
    if (found) return found;
  }

  return (
    voices.find((v) => v.lang === 'en-GB') ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang.startsWith('en')) ||
    null
  );
}

export function speakEnglish(text: string, slow = false): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();

  const utter = new SpeechSynthesisUtterance(text);
  const voice = pickBestEnglishVoice();
  if (voice) utter.voice = voice;
  utter.lang = voice?.lang || 'en-GB';
  utter.rate = slow ? 0.68 : 0.9;
  utter.pitch = 1.05;
  window.speechSynthesis.speak(utter);
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/t-shirt/g, 'tshirt')
    .replace(/t\s+shirt/g, 'tshirt')
    .replace(/50,?000/g, 'fifty thousand')
    .replace(/80,?000/g, 'eighty thousand')
    .replace(/90,?000/g, 'ninety thousand')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b1\b/g, 'one')
    .replace(/\b2\b/g, 'two')
    .replace(/\b3\b/g, 'three')
    .replace(/\b6\b/g, 'six')
    .replace(/\b7\b/g, 'seven')
    .replace(/\b15\b/g, 'fifteen')
    .replace(/\b30\b/g, 'thirty')
    .replace(/\b45\b/g, 'forty five')
    .replace(/\b50\b/g, 'fifty')
    .replace(/\bim\b/g, 'i am')
    .replace(/\bshes\b/g, 'she is')
    .replace(/\bhes\b/g, 'he is')
    .replace(/\bits\b/g, 'it is')
    .replace(/\btheyre\b/g, 'they are')
    .replace(/\bwere\b/g, 'were')
    .replace(/\blets\b/g, 'let us')
    .replace(/\bcant\b/g, 'cannot')
    .replace(/\bisnt\b/g, 'is not')
    .replace(/\bwasnt\b/g, 'was not')
    .replace(/\bwheres\b/g, 'where is')
    .replace(/\bwhats\b/g, 'what is')
    .replace(/\bwhens\b/g, 'when is')
    .replace(/\bvietnam\b/g, 'viet nam')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function evaluateSpokenTranscript(targetText: string, rawTranscript: string): PronunciationResult {
  const displayWords = targetText.trim().split(/\s+/);
  const normSpoken = normalizeText(rawTranscript);
  const spokenTokens = normSpoken ? normSpoken.split(' ') : [];

  let matchedCount = 0;
  const wordBreakdown: WordComparison[] = displayWords.map((origWord) => {
    const cleanTarget = origWord.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanTarget) return { word: origWord, matched: true };

    const isMatched = spokenTokens.some((tok) => {
      if (tok === cleanTarget) return true;
      if (cleanTarget.length >= 4 && levenshtein(tok, cleanTarget) <= 1) return true;
      if (cleanTarget.length >= 7 && levenshtein(tok, cleanTarget) <= 2) return true;
      return false;
    });

    if (isMatched) matchedCount++;
    return { word: origWord, matched: isMatched };
  });

  // Also compare full normalized strings for contractions like "I'm" == "I am"
  const normTarget = normalizeText(targetText);
  const fullDist = levenshtein(normTarget, normSpoken);
  const maxLen = Math.max(normTarget.length, normSpoken.length, 1);
  const charSimilarity = Math.round(((maxLen - fullDist) / maxLen) * 100);
  const wordRatioScore = Math.round((matchedCount / Math.max(displayWords.length, 1)) * 100);

  const score = Math.max(0, Math.min(100, Math.max(charSimilarity, wordRatioScore)));

  let feedbackVi = '';
  if (score >= 85) {
    feedbackVi = 'Phát âm chuẩn và rõ ràng lắm! Giỏi quá! 🌟';
  } else if (score >= 60) {
    feedbackVi = 'Khá tốt rồi! Con chú ý đọc rõ hơn các từ màu cam nhé! 👍';
  } else {
    feedbackVi = 'Con bấm nút Nghe chậm (🐢) rồi đọc to, rõ từng từ lại một lần nữa nhé! 💪';
  }

  return {
    transcript: rawTranscript,
    score,
    wordBreakdown,
    feedbackVi,
    engine: currentEngineMode,
  };
}

export function listenOnceFromMic(timeoutMs = 6000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isSpeechRecognitionSupported()) {
      reject(new Error('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói trực tiếp.'));
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      reject(new Error('Không khởi tạo được bộ nhận diện giọng nói.'));
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          recognition.stop();
        } catch {
          // ignore
        }
        reject(new Error('Chưa nghe rõ giọng của con. Con bấm Mic và nói to hơn một chút nhé!'));
      }
    }, timeoutMs);

    recognition.onresult = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      resolve(transcript);
    };

    recognition.onerror = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (event.error === 'not-allowed') {
        reject(new Error('Trình duyệt chưa được cấp quyền Micro. Hãy bấm Cho phép (Allow) Micro trên thanh địa chỉ nhé!'));
      } else {
        reject(new Error('Chưa thu được âm thanh rõ. Con hãy thử bấm Mic và đọc lại nhé!'));
      }
    };

    recognition.onend = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(new Error('Con hãy giữ nhịp và đọc ngay sau khi bấm nút Mic nhé!'));
      }
    };

    recognition.start();
  });
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
