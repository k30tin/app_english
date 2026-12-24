import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Volume2,
  Turtle,
  Mic,
  RotateCcw,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  BookOpen,
  Lightbulb,
} from 'lucide-react';
import { SkillType, UnitCurriculum } from '../types';
import {
  speakEnglish,
  listenOnceFromMic,
  evaluateSpokenTranscript,
  isSpeechRecognitionSupported,
  PronunciationResult,
} from '../services/speechAiService';
import {
  playClickSound,
  playCorrectSound,
  playEncourageSound,
  playCelebrationFanfare,
  ENCOURAGE_MESSAGES_VI,
  PRAISE_MESSAGES_VI,
} from '../services/soundEffects';

interface LessonPlayerProps {
  unit: UnitCurriculum;
  initialSkill: SkillType;
  onBack: () => void;
  onFinishSkill: (result: {
    unitNumber: number;
    skillType: SkillType;
    score: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
  }) => Promise<void>;
}

const SKILL_META: Record<SkillType, { label: string; emoji: string; color: string }> = {
  vocabulary: { label: 'Từ vựng', emoji: '🃏', color: 'bg-sky-500' },
  grammar: { label: 'Ngữ pháp', emoji: '⚡', color: 'bg-indigo-600' },
  listening: { label: 'Nghe hiểu', emoji: '🎧', color: 'bg-violet-500' },
  reading: { label: 'Đọc hiểu', emoji: '📖', color: 'bg-teal-600' },
  sentence: { label: 'Viết câu', emoji: '🧩', color: 'bg-amber-500' },
  speaking: { label: 'Luyện nói', emoji: '🎤', color: 'bg-rose-500' },
};

function pickRandom(arr: string[]) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  unit,
  initialSkill,
  onBack,
  onFinishSkill,
}) => {
  const availableSkills = useMemo<SkillType[]>(() => {
    const list: SkillType[] = ['vocabulary'];
    if (unit.grammar && unit.grammar.questions.length > 0) list.push('grammar');
    list.push('listening');
    if (unit.reading && unit.reading.questions.length > 0) list.push('reading');
    list.push('sentence', 'speaking');
    return list;
  }, [unit]);

  const [skill, setSkill] = useState<SkillType>(
    availableSkills.includes(initialSkill) ? initialSkill : 'vocabulary'
  );
  const startTimeRef = useRef<number>(Date.now());

  const [summary, setSummary] = useState<{
    score: number;
    stars: number;
    diamonds: number;
  } | null>(null);
  const [savingResult, setSavingResult] = useState(false);

  // ---------------- 1. VOCABULARY STATE ----------------
  const [vocabIndex, setVocabIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [vocabQuizMode, setVocabQuizMode] = useState(false);
  const [vocabQuizIdx, setVocabQuizIdx] = useState(0);
  const [vocabMistakes, setVocabMistakes] = useState(0);
  const [vocabFeedback, setVocabFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // ---------------- 2. GRAMMAR STATE (GRADE 7) ----------------
  const [gramIdx, setGramIdx] = useState(0);
  const [gramSelected, setGramSelected] = useState<number | null>(null);
  const [gramMistakes, setGramMistakes] = useState(0);
  const [gramFeedback, setGramFeedback] = useState<{ ok: boolean; explanation: string } | null>(null);

  // ---------------- 3. LISTENING STATE ----------------
  const [listenIdx, setListenIdx] = useState(0);
  const [listenSelected, setListenSelected] = useState<string | null>(null);
  const [listenMistakes, setListenMistakes] = useState(0);
  const [listenFeedback, setListenFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // ---------------- 4. READING STATE (GRADE 7) ----------------
  const [readIdx, setReadIdx] = useState(0);
  const [readSelected, setReadSelected] = useState<number | null>(null);
  const [readMistakes, setReadMistakes] = useState(0);
  const [readFeedback, setReadFeedback] = useState<{ ok: boolean; explanation: string } | null>(null);

  // ---------------- 5. SENTENCE SCRAMBLE STATE ----------------
  const [sentIdx, setSentIdx] = useState(0);
  const [pickedWordIndices, setPickedWordIndices] = useState<number[]>([]);
  const [sentMistakes, setSentMistakes] = useState(0);
  const [sentFeedback, setSentFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // ---------------- 6. SPEAKING STATE ----------------
  const [speakIdx, setSpeakIdx] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [speakResult, setSpeakResult] = useState<PronunciationResult | null>(null);
  const [speakError, setSpeakError] = useState('');
  const [speakScores, setSpeakScores] = useState<number[]>([]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    setSummary(null);

    setVocabIndex(0);
    setCardFlipped(false);
    setVocabQuizMode(false);
    setVocabQuizIdx(0);
    setVocabMistakes(0);
    setVocabFeedback(null);

    setGramIdx(0);
    setGramSelected(null);
    setGramMistakes(0);
    setGramFeedback(null);

    setListenIdx(0);
    setListenSelected(null);
    setListenMistakes(0);
    setListenFeedback(null);

    setReadIdx(0);
    setReadSelected(null);
    setReadMistakes(0);
    setReadFeedback(null);

    setSentIdx(0);
    setPickedWordIndices([]);
    setSentMistakes(0);
    setSentFeedback(null);

    setSpeakIdx(0);
    setIsRecording(false);
    setSpeakResult(null);
    setSpeakError('');
    setSpeakScores([]);
  }, [skill, unit.unitNumber, unit.gradeLevel]);

  useEffect(() => {
    if (summary) return;
    if (skill === 'vocabulary' && !vocabQuizMode && unit.vocabulary[vocabIndex]) {
      speakEnglish(unit.vocabulary[vocabIndex].word);
    } else if (skill === 'listening' && unit.listening[listenIdx]) {
      speakEnglish(unit.listening[listenIdx].audioText);
    } else if (skill === 'speaking' && unit.speaking[speakIdx]) {
      speakEnglish(unit.speaking[speakIdx].targetText);
    }
  }, [skill, vocabIndex, vocabQuizMode, listenIdx, speakIdx, summary, unit]);

  const completeCurrentSkill = async (score: number, correctCount: number, totalQuestions: number) => {
    const cleanScore = Math.max(40, Math.min(100, Math.round(score)));
    const stars = cleanScore >= 90 ? 3 : cleanScore >= 70 ? 2 : 1;
    const diamonds = stars * 10 + (cleanScore === 100 ? 10 : 0);
    const durationSeconds = Math.max(10, Math.round((Date.now() - startTimeRef.current) / 1000));

    playCelebrationFanfare();
    setSummary({ score: cleanScore, stars, diamonds });
    setSavingResult(true);
    try {
      await onFinishSkill({
        unitNumber: unit.unitNumber,
        skillType: skill,
        score: cleanScore,
        correctCount,
        totalQuestions,
        durationSeconds,
      });
    } finally {
      setSavingResult(false);
    }
  };

  // ==================== VOCABULARY QUIZ HELPERS ====================
  const vocabQuizList = unit.vocabulary;
  const currentVocabQuizTarget = vocabQuizList[vocabQuizIdx];

  const currentVocabQuizChoices = useMemo(() => {
    if (!currentVocabQuizTarget) return [];
    const others = unit.vocabulary.filter((v) => v.id !== currentVocabQuizTarget.id);
    const rotated = others
      .slice(vocabQuizIdx % Math.max(others.length, 1))
      .concat(others.slice(0, vocabQuizIdx % Math.max(others.length, 1)))
      .slice(0, 3);
    const combined = [...rotated, currentVocabQuizTarget];
    const shift = (vocabQuizIdx * 3 + unit.unitNumber) % combined.length;
    return combined.slice(shift).concat(combined.slice(0, shift));
  }, [currentVocabQuizTarget, unit.vocabulary, unit.unitNumber, vocabQuizIdx]);

  const handleVocabQuizPick = (pickedId: string) => {
    if (!currentVocabQuizTarget || vocabFeedback?.ok) return;
    if (pickedId === currentVocabQuizTarget.id) {
      playCorrectSound();
      speakEnglish(currentVocabQuizTarget.word);
      setVocabFeedback({ ok: true, msg: pickRandom(PRAISE_MESSAGES_VI) });
    } else {
      playEncourageSound();
      setVocabMistakes((m) => m + 1);
      setVocabFeedback({ ok: false, msg: pickRandom(ENCOURAGE_MESSAGES_VI) });
    }
  };

  const nextVocabQuiz = () => {
    setVocabFeedback(null);
    if (vocabQuizIdx + 1 < vocabQuizList.length) {
      setVocabQuizIdx((i) => i + 1);
      speakEnglish(vocabQuizList[vocabQuizIdx + 1].word);
    } else {
      const score = Math.max(60, 100 - vocabMistakes * 7);
      completeCurrentSkill(score, vocabQuizList.length, vocabQuizList.length);
    }
  };

  // ==================== GRAMMAR HANDLERS (GRADE 7) ====================
  const grammarQuestions = unit.grammar?.questions || [];
  const currentGramQ = grammarQuestions[gramIdx];

  const handleGrammarPick = (optIdx: number) => {
    if (!currentGramQ || gramFeedback?.ok) return;
    setGramSelected(optIdx);
    if (optIdx === currentGramQ.correctIndex) {
      playCorrectSound();
      setGramFeedback({ ok: true, explanation: currentGramQ.explanationVi });
    } else {
      playEncourageSound();
      setGramMistakes((m) => m + 1);
      setGramFeedback({
        ok: false,
        explanation: `Chưa chính xác! Gợi ý: ${currentGramQ.explanationVi}`,
      });
    }
  };

  const nextGrammarQuestion = () => {
    setGramSelected(null);
    setGramFeedback(null);
    if (gramIdx + 1 < grammarQuestions.length) {
      setGramIdx((i) => i + 1);
    } else {
      const score = Math.max(55, 100 - gramMistakes * 10);
      completeCurrentSkill(score, grammarQuestions.length, grammarQuestions.length);
    }
  };

  // ==================== LISTENING HANDLERS ====================
  const currentListenQ = unit.listening[listenIdx];

  const handleListeningOption = (optId: string) => {
    if (!currentListenQ || listenFeedback?.ok) return;
    setListenSelected(optId);
    if (optId === currentListenQ.correctOptionId) {
      playCorrectSound();
      setListenFeedback({ ok: true, msg: pickRandom(PRAISE_MESSAGES_VI) });
    } else {
      playEncourageSound();
      setListenMistakes((m) => m + 1);
      setListenFeedback({ ok: false, msg: pickRandom(ENCOURAGE_MESSAGES_VI) });
    }
  };

  const nextListeningQuestion = () => {
    setListenSelected(null);
    setListenFeedback(null);
    if (listenIdx + 1 < unit.listening.length) {
      setListenIdx((i) => i + 1);
    } else {
      const score = Math.max(55, 100 - listenMistakes * 8);
      completeCurrentSkill(score, unit.listening.length, unit.listening.length);
    }
  };

  // ==================== READING HANDLERS (GRADE 7) ====================
  const readingQuestions = unit.reading?.questions || [];
  const currentReadQ = readingQuestions[readIdx];

  const handleReadingPick = (optIdx: number) => {
    if (!currentReadQ || readFeedback?.ok) return;
    setReadSelected(optIdx);
    if (optIdx === currentReadQ.correctIndex) {
      playCorrectSound();
      setReadFeedback({ ok: true, explanation: currentReadQ.explanationVi });
    } else {
      playEncourageSound();
      setReadMistakes((m) => m + 1);
      setReadFeedback({
        ok: false,
        explanation: `Hãy đọc kỹ lại đoạn văn nhé! Gợi ý: ${currentReadQ.explanationVi}`,
      });
    }
  };

  const nextReadingQuestion = () => {
    setReadSelected(null);
    setReadFeedback(null);
    if (readIdx + 1 < readingQuestions.length) {
      setReadIdx((i) => i + 1);
    } else {
      const score = Math.max(60, 100 - readMistakes * 10);
      completeCurrentSkill(score, readingQuestions.length, readingQuestions.length);
    }
  };

  // ==================== SENTENCE BUILDER HANDLERS ====================
  const currentSentenceQ = unit.sentences[sentIdx];

  const handlePickWord = (wordIdx: number) => {
    if (sentFeedback?.ok) return;
    playClickSound();
    if (pickedWordIndices.includes(wordIdx)) return;
    const pickedWord = currentSentenceQ.words[wordIdx];
    if (pickedWord !== '?' && pickedWord !== '.') {
      speakEnglish(pickedWord);
    }
    setPickedWordIndices((prev) => [...prev, wordIdx]);
    setSentFeedback(null);
  };

  const handleRemovePickedWord = (posInPicked: number) => {
    if (sentFeedback?.ok) return;
    playClickSound();
    setPickedWordIndices((prev) => prev.filter((_, idx) => idx !== posInPicked));
    setSentFeedback(null);
  };

  const checkSentenceOrder = () => {
    if (!currentSentenceQ) return;
    const built = pickedWordIndices.map((idx) => currentSentenceQ.words[idx]).join(' ');
    if (built.trim() === currentSentenceQ.correctSentence.trim()) {
      playCorrectSound();
      speakEnglish(currentSentenceQ.correctSentence.replace(/\s+([?.!])/g, '$1'));
      setSentFeedback({ ok: true, msg: pickRandom(PRAISE_MESSAGES_VI) });
    } else {
      playEncourageSound();
      setSentMistakes((m) => m + 1);
      setSentFeedback({
        ok: false,
        msg: 'Thứ tự từ chưa khớp rồi! Hãy bấm vào thẻ từ để xếp lại hoặc nghe câu gợi ý nhé! 💡',
      });
    }
  };

  const nextSentenceQuestion = () => {
    setPickedWordIndices([]);
    setSentFeedback(null);
    if (sentIdx + 1 < unit.sentences.length) {
      setSentIdx((i) => i + 1);
    } else {
      const score = Math.max(55, 100 - sentMistakes * 10);
      completeCurrentSkill(score, unit.sentences.length, unit.sentences.length);
    }
  };

  // ==================== SPEAKING HANDLERS ====================
  const currentSpeakQ = unit.speaking[speakIdx];

  const handleStartMic = async () => {
    if (!currentSpeakQ || isRecording) return;
    setSpeakError('');
    setSpeakResult(null);
    setIsRecording(true);
    try {
      const transcript = await listenOnceFromMic(7000);
      const evaluation = evaluateSpokenTranscript(currentSpeakQ.targetText, transcript);
      setSpeakResult(evaluation);
      if (evaluation.score >= 70) {
        playCorrectSound();
      } else {
        playEncourageSound();
      }
    } catch (err) {
      setSpeakError(err instanceof Error ? err.message : 'Không thu được giọng đọc.');
    } finally {
      setIsRecording(false);
    }
  };

  const handleFallbackGuidedRead = () => {
    if (!currentSpeakQ) return;
    speakEnglish(currentSpeakQ.targetText);
    const evaluation = evaluateSpokenTranscript(currentSpeakQ.targetText, currentSpeakQ.targetText);
    setSpeakResult({
      ...evaluation,
      score: 85,
      feedbackVi: 'Bạn đã luyện đọc to theo máy rất tốt! Tiếp tục phát huy nhé! 🌟',
    });
    playCorrectSound();
  };

  const nextSpeakingQuestion = () => {
    const earned = speakResult ? speakResult.score : 80;
    const updatedScores = [...speakScores, earned];
    setSpeakScores(updatedScores);
    setSpeakResult(null);
    setSpeakError('');

    if (speakIdx + 1 < unit.speaking.length) {
      setSpeakIdx((i) => i + 1);
    } else {
      const avg = Math.round(updatedScores.reduce((a, b) => a + b, 0) / updatedScores.length);
      completeCurrentSkill(avg, updatedScores.filter((s) => s >= 70).length, unit.speaking.length);
    }
  };

  const getProgressPercent = () => {
    if (summary) return 100;
    if (skill === 'vocabulary') {
      const total = unit.vocabulary.length + vocabQuizList.length;
      const done = vocabQuizMode ? unit.vocabulary.length + vocabQuizIdx : vocabIndex;
      return Math.round((done / Math.max(total, 1)) * 100);
    }
    if (skill === 'grammar') return Math.round((gramIdx / Math.max(grammarQuestions.length, 1)) * 100);
    if (skill === 'listening') return Math.round((listenIdx / Math.max(unit.listening.length, 1)) * 100);
    if (skill === 'reading') return Math.round((readIdx / Math.max(readingQuestions.length, 1)) * 100);
    if (skill === 'sentence') return Math.round((sentIdx / Math.max(unit.sentences.length, 1)) * 100);
    return Math.round((speakIdx / Math.max(unit.speaking.length, 1)) * 100);
  };

  const nextSkill = availableSkills[availableSkills.indexOf(skill) + 1] || null;
  const isG7 = unit.gradeLevel === 7;

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            onBack();
          }}
          className="btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 font-extrabold text-slate-700 hover:border-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Danh sách bài học
        </button>

        <div className="text-right">
          <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-600">
            {isG7 ? 'Tiếng Anh 7' : 'Tiếng Anh 4'} • Unit {unit.unitNumber}
          </span>
          <h2 className="text-lg sm:text-xl font-black text-slate-800 leading-tight">
            {unit.topicEmoji} {unit.titleEn}
          </h2>
        </div>
      </div>

      {/* Dynamic Skill Switcher Pills (4 skills for Grade 4; 6 skills for Grade 7) */}
      <div
        className={`grid gap-2 mb-4 ${
          availableSkills.length === 6 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {availableSkills.map((sk) => {
          const meta = SKILL_META[sk];
          const active = skill === sk;
          return (
            <button
              key={sk}
              type="button"
              onClick={() => {
                playClickSound();
                setSkill(sk);
              }}
              className={`btn-3d py-2.5 px-2 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1 border-2 transition-all cursor-pointer ${
                active
                  ? `${meta.color} text-white border-transparent shadow-md scale-[1.02]`
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
              }`}
            >
              <span>{meta.emoji}</span>
              <span>{meta.label}</span>
            </button>
          );
        })}
      </div>

      {/* Progress Bar */}
      <div className="bg-white p-2.5 rounded-2xl border-2 border-slate-100 mb-5 shadow-2xs">
        <div className="flex justify-between text-xs font-extrabold text-slate-500 mb-1 px-1">
          <span>Tiến độ phần {SKILL_META[skill].label}</span>
          <span>{getProgressPercent()}%</span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400 transition-all duration-500 rounded-full"
            style={{ width: `${Math.max(8, getProgressPercent())}%` }}
          />
        </div>
      </div>

      {/* ==================== CELEBRATION SUMMARY SCREEN ==================== */}
      {summary ? (
        <div className="bg-white rounded-3xl shadow-xl border-4 border-amber-300 p-6 sm:p-10 text-center animate-pop">
          <div className="text-6xl mb-3 animate-float">🏆</div>
          <h3 className="text-3xl font-black text-slate-800 mb-1">Hoàn Thành Xuất Sắc!</h3>
          <p className="text-slate-600 font-bold mb-6">
            Bạn vừa chinh phục phần <span className="text-indigo-600">{SKILL_META[skill].label}</span> của Unit {unit.unitNumber}!
          </p>

          <div className="flex justify-center gap-3 text-5xl mb-6">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={idx <= summary.stars ? 'opacity-100 scale-110' : 'opacity-25 grayscale'}
              >
                ⭐
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto mb-8">
            <div className="p-3 rounded-2xl bg-sky-50 border-2 border-sky-200">
              <div className="text-xs font-bold text-sky-700">Điểm số</div>
              <div className="text-2xl font-black text-sky-900">{summary.score}</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-200">
              <div className="text-xs font-bold text-amber-700">Sao thưởng</div>
              <div className="text-2xl font-black text-amber-900">+{summary.stars} ⭐</div>
            </div>
            <div className="p-3 rounded-2xl bg-pink-50 border-2 border-pink-200">
              <div className="text-xs font-bold text-pink-700">Kim cương</div>
              <div className="text-2xl font-black text-pink-900">+{summary.diamonds} 💎</div>
            </div>
          </div>

          {savingResult && (
            <p className="text-xs font-bold text-slate-400 mb-4">
              Đang đồng bộ điểm số lên đám mây Supabase...
            </p>
          )}

          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playClickSound();
                setSummary(null);
              }}
              className="btn-3d px-6 py-3.5 rounded-2xl border-2 border-slate-200 bg-white font-extrabold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Luyện lại phần này
            </button>

            {nextSkill ? (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setSkill(nextSkill);
                }}
                className="btn-3d px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-lg shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Sang phần {SKILL_META[nextSkill].label}</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  onBack();
                }}
                className="btn-3d px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold text-lg shadow-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-5 h-5" /> Về nâng cấp Linh vật!
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* ==================== SKILL 1: VOCABULARY FLASHCARDS + QUIZ ==================== */}
          {skill === 'vocabulary' && !vocabQuizMode && unit.vocabulary[vocabIndex] && (
            <div className="bg-white rounded-3xl shadow-xl border-4 border-sky-200 p-5 sm:p-8 animate-pop">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-extrabold text-sky-700 bg-sky-50 px-3 py-1 rounded-full">
                  Thẻ từ {vocabIndex + 1} / {unit.vocabulary.length}
                </span>
                <span className="text-xs font-bold text-slate-400">
                  Bấm vào thẻ để xem câu ví dụ 💡
                </span>
              </div>

              <div
                onClick={() => {
                  playClickSound();
                  setCardFlipped((f) => !f);
                  speakEnglish(
                    !cardFlipped
                      ? unit.vocabulary[vocabIndex].exampleEn
                      : unit.vocabulary[vocabIndex].word
                  );
                }}
                className={`cursor-pointer rounded-3xl border-3 p-6 sm:p-10 text-center transition-all select-none ${unit.vocabulary[vocabIndex].colorClass} hover:shadow-md`}
              >
                <div className="text-7xl sm:text-8xl mb-4 animate-float">
                  {unit.vocabulary[vocabIndex].emoji}
                </div>
                <div className="text-3xl sm:text-4xl font-black text-slate-900 mb-1">
                  {unit.vocabulary[vocabIndex].word}
                </div>
                <div className="text-base sm:text-lg font-bold text-slate-500 mb-3">
                  {unit.vocabulary[vocabIndex].ipa}
                </div>
                <div className="inline-block px-5 py-2 rounded-2xl bg-white/90 text-xl sm:text-2xl font-extrabold text-sky-800 shadow-2xs">
                  {unit.vocabulary[vocabIndex].meaningVi}
                </div>

                {cardFlipped && (
                  <div className="mt-5 pt-4 border-t-2 border-white/70 animate-pop">
                    <div className="text-lg sm:text-xl font-extrabold text-slate-800">
                      “{unit.vocabulary[vocabIndex].exampleEn}”
                    </div>
                    <div className="text-sm font-bold text-slate-600 mt-0.5">
                      {unit.vocabulary[vocabIndex].exampleVi}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={() => speakEnglish(unit.vocabulary[vocabIndex].word, false)}
                  className="btn-3d px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold flex items-center gap-2 shadow-md cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" /> Nghe chuẩn
                </button>
                <button
                  type="button"
                  onClick={() => speakEnglish(unit.vocabulary[vocabIndex].word, true)}
                  className="btn-3d px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <Turtle className="w-5 h-5" /> Nghe chậm
                </button>
              </div>

              <div className="flex items-center justify-between mt-7 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={vocabIndex === 0}
                  onClick={() => {
                    playClickSound();
                    setCardFlipped(false);
                    setVocabIndex((i) => Math.max(0, i - 1));
                  }}
                  className="btn-3d px-4 py-2.5 rounded-2xl border-2 border-slate-200 font-extrabold text-slate-600 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Từ trước
                </button>

                {vocabIndex + 1 < unit.vocabulary.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setCardFlipped(false);
                      setVocabIndex((i) => i + 1);
                    }}
                    className="btn-3d px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    Từ tiếp theo <ChevronRight className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setVocabQuizMode(true);
                      setVocabQuizIdx(0);
                      speakEnglish(vocabQuizList[0].word);
                    }}
                    className="btn-3d px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-extrabold flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" /> Kiểm tra trí nhớ 8 từ!
                  </button>
                )}
              </div>
            </div>
          )}

          {skill === 'vocabulary' && vocabQuizMode && currentVocabQuizTarget && (
            <div className="bg-white rounded-3xl shadow-xl border-4 border-sky-200 p-5 sm:p-8 animate-pop">
              <div className="text-center mb-5">
                <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-extrabold text-xs mb-2">
                  Thử thách từ vựng {vocabQuizIdx + 1} / {vocabQuizList.length}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-800">
                  “<span className="text-sky-600">{currentVocabQuizTarget.word}</span>” có nghĩa là gì?
                </h3>
                <button
                  type="button"
                  onClick={() => speakEnglish(currentVocabQuizTarget.word)}
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-extrabold text-sky-600 hover:underline cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" /> Nghe lại phát âm
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {currentVocabQuizChoices.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleVocabQuizPick(item.id)}
                    className="btn-3d p-4 sm:p-5 rounded-3xl border-3 border-slate-200 hover:border-sky-400 bg-sky-50/40 flex flex-col items-center gap-2 text-center cursor-pointer"
                  >
                    <span className="text-4xl sm:text-5xl">{item.emoji}</span>
                    <span className="text-base sm:text-lg font-extrabold text-slate-800">
                      {item.meaningVi}
                    </span>
                  </button>
                ))}
              </div>

              {vocabFeedback && (
                <div
                  className={`mt-5 p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pop ${
                    vocabFeedback.ok
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <span className="font-extrabold">{vocabFeedback.msg}</span>
                  {vocabFeedback.ok && (
                    <button
                      type="button"
                      onClick={nextVocabQuiz}
                      className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-500 text-white font-extrabold shrink-0 cursor-pointer"
                    >
                      Tiếp tục →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== SKILL 2 (GRADE 7): GRAMMAR FOCUS & QUIZ ==================== */}
          {skill === 'grammar' && unit.grammar && currentGramQ && (
            <div className="space-y-4 animate-pop">
              {/* Grammar Formula Reference Card */}
              <div className="bg-gradient-to-r from-indigo-50 to-violet-50 rounded-3xl border-2 border-indigo-200 p-5">
                <div className="flex items-center gap-2 text-indigo-800 font-black text-sm sm:text-base mb-2.5">
                  <Lightbulb className="w-5 h-5 text-amber-500 shrink-0" />
                  <span>Ngữ pháp trọng tâm: {unit.grammar.topicTitle}</span>
                </div>
                <div className="space-y-2">
                  {unit.grammar.summaryNotes.map((note, idx) => (
                    <div key={idx} className="bg-white/90 rounded-2xl p-3 border border-indigo-100 text-xs sm:text-sm">
                      <div className="font-bold text-slate-700">{note.rule}</div>
                      <div className="font-extrabold text-indigo-700 mt-1">👉 VD: {note.example}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Grammar Multiple Choice Question */}
              <div className="bg-white rounded-3xl shadow-xl border-4 border-indigo-200 p-5 sm:p-8">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs sm:text-sm font-extrabold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
                    Câu ngữ pháp {gramIdx + 1} / {grammarQuestions.length}
                  </span>
                </div>

                <h3 className="text-lg sm:text-2xl font-black text-slate-800 mb-5 leading-snug">
                  {currentGramQ.question}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentGramQ.options.map((opt, idx) => {
                    const isChosen = gramSelected === idx;
                    const isRight = gramFeedback?.ok && idx === currentGramQ.correctIndex;
                    const letter = ['A', 'B', 'C', 'D'][idx] || '';
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleGrammarPick(idx)}
                        className={`btn-3d p-4 rounded-2xl border-2 text-left font-extrabold text-base flex items-center gap-3 transition-all cursor-pointer ${
                          isRight
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                            : isChosen && !gramFeedback?.ok
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : 'border-slate-200 hover:border-indigo-400 bg-slate-50/60 text-slate-800'
                        }`}
                      >
                        <span className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-sm font-black text-indigo-700 shrink-0">
                          {letter}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {gramFeedback && (
                  <div
                    className={`mt-5 p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pop ${
                      gramFeedback.ok
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    <div className="text-sm font-bold">
                      <div className="font-black mb-0.5">
                        {gramFeedback.ok ? '✅ Chính xác!' : '💡 Thử chọn lại nhé!'}
                      </div>
                      <div>{gramFeedback.explanation}</div>
                    </div>
                    {gramFeedback.ok && (
                      <button
                        type="button"
                        onClick={nextGrammarQuestion}
                        className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold shrink-0 cursor-pointer"
                      >
                        Câu tiếp theo →
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== SKILL 3: LISTENING GAME ==================== */}
          {skill === 'listening' && currentListenQ && (
            <div className="bg-white rounded-3xl shadow-xl border-4 border-violet-200 p-5 sm:p-8 animate-pop">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-extrabold text-violet-700 bg-violet-50 px-3 py-1 rounded-full">
                  Câu nghe {listenIdx + 1} / {unit.listening.length}
                </span>
              </div>

              <div className="text-center mb-6">
                <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-4">
                  {currentListenQ.promptVi}
                </h3>

                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentListenQ.audioText, false)}
                    className="btn-3d px-7 py-4 rounded-3xl bg-gradient-to-r from-violet-500 to-purple-600 text-white font-extrabold text-lg shadow-lg flex items-center gap-2.5 cursor-pointer"
                  >
                    <Volume2 className="w-6 h-6" /> Bấm nghe nội dung
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentListenQ.audioText, true)}
                    className="btn-3d px-4 py-4 rounded-3xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Turtle className="w-6 h-6" /> Chậm
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {currentListenQ.options.map((opt) => {
                  const isChosen = listenSelected === opt.id;
                  const isRight = listenFeedback?.ok && opt.id === currentListenQ.correctOptionId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleListeningOption(opt.id)}
                      className={`btn-3d p-4 sm:p-6 rounded-3xl border-3 flex flex-col items-center text-center transition-all cursor-pointer ${
                        isRight
                          ? 'border-emerald-500 bg-emerald-50 scale-[1.02]'
                          : isChosen && !listenFeedback?.ok
                          ? 'border-amber-400 bg-amber-50'
                          : 'border-slate-200 hover:border-violet-400 bg-slate-50/50'
                      }`}
                    >
                      <span className="text-4xl sm:text-5xl mb-2">{opt.emoji}</span>
                      <span className="text-base sm:text-xl font-black text-slate-800">
                        {opt.label}
                      </span>
                      {opt.subLabel && (
                        <span className="text-xs font-bold text-slate-500 mt-0.5">
                          {opt.subLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {listenFeedback && (
                <div
                  className={`mt-6 p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pop ${
                    listenFeedback.ok
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <div>
                    <div className="font-extrabold">{listenFeedback.msg}</div>
                    {listenFeedback.ok && (
                      <div className="text-xs font-bold text-emerald-700 mt-0.5">
                        Transcript: “{currentListenQ.audioText}”
                      </div>
                    )}
                  </div>
                  {listenFeedback.ok && (
                    <button
                      type="button"
                      onClick={nextListeningQuestion}
                      className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-500 text-white font-extrabold shrink-0 cursor-pointer"
                    >
                      Câu tiếp theo →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== SKILL 4 (GRADE 7): READING COMPREHENSION ==================== */}
          {skill === 'reading' && unit.reading && currentReadQ && (
            <div className="space-y-4 animate-pop">
              {/* Reading Passage Card */}
              <div className="bg-white rounded-3xl shadow-md border-3 border-teal-200 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 text-teal-800 font-black text-base sm:text-lg">
                    <BookOpen className="w-5 h-5 text-teal-600" />
                    <span>{unit.reading.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => speakEnglish(unit.reading!.passage, false)}
                      className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Nghe bài đọc
                    </button>
                    <button
                      type="button"
                      onClick={() => speakEnglish(unit.reading!.passage, true)}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Turtle className="w-3.5 h-3.5" /> Chậm
                    </button>
                  </div>
                </div>

                <p className="text-slate-700 font-semibold text-sm sm:text-base leading-relaxed bg-teal-50/40 p-4 rounded-2xl border border-teal-100">
                  {unit.reading.passage}
                </p>

                {unit.reading.glossaryVi && (
                  <div className="mt-3 text-xs font-bold text-teal-800 bg-teal-50 px-3.5 py-2 rounded-xl">
                    📌 Từ vựng gợi ý: {unit.reading.glossaryVi}
                  </div>
                )}
              </div>

              {/* Comprehension Question Card */}
              <div className="bg-white rounded-3xl shadow-xl border-4 border-teal-200 p-5 sm:p-7">
                <div className="mb-3">
                  <span className="text-xs sm:text-sm font-extrabold text-teal-700 bg-teal-50 px-3 py-1 rounded-full">
                    Câu hỏi đọc hiểu {readIdx + 1} / {readingQuestions.length}
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-black text-slate-800 mb-4">
                  {currentReadQ.question}
                </h3>

                <div className="space-y-2.5">
                  {currentReadQ.options.map((opt, idx) => {
                    const isChosen = readSelected === idx;
                    const isRight = readFeedback?.ok && idx === currentReadQ.correctIndex;
                    const letter = ['A', 'B', 'C', 'D'][idx] || '';
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleReadingPick(idx)}
                        className={`btn-3d w-full p-3.5 rounded-2xl border-2 text-left font-extrabold text-sm sm:text-base flex items-center gap-3 cursor-pointer ${
                          isRight
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : isChosen && !readFeedback?.ok
                            ? 'border-amber-400 bg-amber-50 text-amber-950'
                            : 'border-slate-200 hover:border-teal-400 bg-slate-50/50 text-slate-800'
                        }`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-xs font-black text-teal-700 shrink-0">
                          {letter}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                {readFeedback && (
                  <div
                    className={`mt-5 p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pop ${
                      readFeedback.ok
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    <div className="text-sm font-bold">{readFeedback.explanation}</div>
                    {readFeedback.ok && (
                      <button
                        type="button"
                        onClick={nextReadingQuestion}
                        className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-600 text-white font-extrabold shrink-0 cursor-pointer"
                      >
                        Câu tiếp theo →
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== SKILL 5: SENTENCE BUILDER ==================== */}
          {skill === 'sentence' && currentSentenceQ && (
            <div className="bg-white rounded-3xl shadow-xl border-4 border-amber-200 p-5 sm:p-8 animate-pop">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-extrabold text-amber-800 bg-amber-50 px-3 py-1 rounded-full">
                  Mẫu câu {sentIdx + 1} / {unit.sentences.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish(currentSentenceQ.correctSentence.replace(/\s+([?.!])/g, '$1'), true)
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 bg-amber-100 px-3 py-1.5 rounded-full hover:bg-amber-200 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Nghe gợi ý câu
                </button>
              </div>

              <div className="text-center mb-5">
                <div className="text-5xl mb-2">{currentSentenceQ.emoji}</div>
                <p className="text-sm font-bold text-slate-500">Sắp xếp các cụm từ thành câu hoàn chỉnh:</p>
                <h3 className="text-xl sm:text-2xl font-black text-slate-800 mt-1">
                  “{currentSentenceQ.meaningVi}”
                </h3>
              </div>

              <div className="min-h-20 p-4 rounded-2xl bg-amber-50/70 border-3 border-dashed border-amber-300 flex flex-wrap items-center justify-center gap-2 mb-5">
                {pickedWordIndices.length === 0 ? (
                  <span className="text-slate-400 font-bold text-sm">
                    👆 Bấm vào các thẻ từ bên dưới để ghép câu tại đây
                  </span>
                ) : (
                  pickedWordIndices.map((wordIdx, pos) => (
                    <button
                      key={`${wordIdx}-${pos}`}
                      type="button"
                      onClick={() => handleRemovePickedWord(pos)}
                      className="btn-3d px-3.5 py-2 rounded-2xl bg-white border-2 border-amber-400 text-base sm:text-lg font-black text-slate-800 shadow-2xs cursor-pointer"
                    >
                      {currentSentenceQ.words[wordIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap justify-center gap-2 mb-6">
                {currentSentenceQ.words.map((word, idx) => {
                  const used = pickedWordIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={used}
                      onClick={() => handlePickWord(idx)}
                      className={`btn-3d px-4 py-2.5 rounded-2xl border-2 text-base sm:text-lg font-extrabold transition-all cursor-pointer ${
                        used
                          ? 'bg-slate-100 border-slate-200 text-transparent select-none'
                          : 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-900 shadow-2xs'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setPickedWordIndices([]);
                    setSentFeedback(null);
                  }}
                  className="btn-3d px-5 py-3 rounded-2xl border-2 border-slate-200 font-extrabold text-slate-600 cursor-pointer"
                >
                  Xếp lại
                </button>
                <button
                  type="button"
                  disabled={pickedWordIndices.length < currentSentenceQ.words.length}
                  onClick={checkSentenceOrder}
                  className="btn-3d px-8 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 disabled:opacity-40 text-white font-extrabold text-lg shadow-md flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-5 h-5" /> Kiểm tra câu
                </button>
              </div>

              {sentFeedback && (
                <div
                  className={`mt-5 p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-3 animate-pop ${
                    sentFeedback.ok
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <span className="font-extrabold">{sentFeedback.msg}</span>
                  {sentFeedback.ok && (
                    <button
                      type="button"
                      onClick={nextSentenceQuestion}
                      className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-500 text-white font-extrabold shrink-0 cursor-pointer"
                    >
                      Câu tiếp theo →
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ==================== SKILL 6: SPEAKING & PRONUNCIATION ==================== */}
          {skill === 'speaking' && currentSpeakQ && (
            <div className="bg-white rounded-3xl shadow-xl border-4 border-rose-200 p-5 sm:p-8 animate-pop text-center">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-extrabold text-rose-700 bg-rose-50 px-3 py-1 rounded-full">
                  Luyện nói {speakIdx + 1} / {unit.speaking.length}
                </span>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                  Miễn phí 100% • Web Speech
                </span>
              </div>

              <div className="text-6xl mb-3 animate-float">{currentSpeakQ.emoji}</div>
              <div className="text-2xl sm:text-3xl font-black text-slate-900 mb-1">
                “{currentSpeakQ.targetText}”
              </div>
              <div className="text-sm sm:text-base font-bold text-slate-500 mb-2">
                {currentSpeakQ.ipaHint}
              </div>
              <div className="inline-block px-4 py-1.5 rounded-xl bg-rose-50 text-rose-800 font-extrabold text-sm sm:text-base mb-3">
                {currentSpeakQ.meaningVi}
              </div>
              <p className="text-xs sm:text-sm font-bold text-amber-700 mb-5">
                💡 Lưu ý phát âm: {currentSpeakQ.tipVi}
              </p>

              <div className="flex flex-wrap justify-center gap-3 mb-6">
                <button
                  type="button"
                  onClick={() => speakEnglish(currentSpeakQ.targetText, false)}
                  className="btn-3d px-5 py-3 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-5 h-5" /> Nghe mẫu
                </button>
                <button
                  type="button"
                  onClick={() => speakEnglish(currentSpeakQ.targetText, true)}
                  className="btn-3d px-5 py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold flex items-center gap-2 cursor-pointer"
                >
                  <Turtle className="w-5 h-5" /> Nghe chậm
                </button>
              </div>

              {isSpeechRecognitionSupported() ? (
                <div className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={handleStartMic}
                    disabled={isRecording}
                    className={`btn-3d w-24 h-24 rounded-full flex flex-col items-center justify-center text-white font-extrabold shadow-xl transition-all cursor-pointer ${
                      isRecording
                        ? 'bg-rose-600 ring-8 ring-rose-200 animate-pulse'
                        : 'bg-gradient-to-br from-rose-500 to-pink-600 hover:scale-105'
                    }`}
                  >
                    <Mic className="w-9 h-9 mb-0.5" />
                    <span className="text-[11px]">{isRecording ? 'Đang nghe...' : 'Bấm đọc'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFallbackGuidedRead}
                    className="mt-3 text-xs font-bold text-slate-400 hover:text-sky-600 underline cursor-pointer"
                  >
                    Thiết bị không có Micro? Bấm vào đây để xác nhận đã tự đọc to
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 max-w-md mx-auto">
                  <p className="text-sm font-bold text-sky-900 mb-3">
                    Trình duyệt hiện tại chưa bật nhận diện Micro trực tiếp. Hãy bấm <b>Nghe mẫu</b>, luyện đọc to 2 lần rồi bấm xác nhận bên dưới nhé!
                  </p>
                  <button
                    type="button"
                    onClick={handleFallbackGuidedRead}
                    className="btn-3d px-6 py-3 rounded-2xl bg-emerald-500 text-white font-extrabold cursor-pointer"
                  >
                    Đã đọc to và rõ! 🌟
                  </button>
                </div>
              )}

              {speakError && (
                <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-bold">
                  {speakError}
                </div>
              )}

              {speakResult && (
                <div className="mt-6 p-5 rounded-3xl bg-slate-50 border-2 border-slate-200 animate-pop">
                  <div className="text-sm font-bold text-slate-500 mb-2">
                    Độ chính xác phát âm:{' '}
                    <span className="text-2xl font-black text-rose-600">{speakResult.score}%</span>
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 my-3">
                    {speakResult.wordBreakdown.map((wb, i) => (
                      <span
                        key={i}
                        className={`px-3 py-1.5 rounded-xl text-base sm:text-lg font-black ${
                          wb.matched
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}
                      >
                        {wb.word}
                      </span>
                    ))}
                  </div>

                  <p className="font-extrabold text-slate-700 mb-4">{speakResult.feedbackVi}</p>

                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleStartMic}
                      className="btn-3d px-5 py-2.5 rounded-xl border-2 border-rose-200 bg-white text-rose-700 font-extrabold cursor-pointer"
                    >
                      🎤 Đọc thử lại
                    </button>
                    <button
                      type="button"
                      onClick={nextSpeakingQuestion}
                      className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-500 text-white font-extrabold cursor-pointer"
                    >
                      Câu tiếp theo →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
