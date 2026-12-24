import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Clock,
  Volume2,
  Turtle,
  Flag,
  CheckCircle2,
  XCircle,
  Send,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Award,
  BookOpen,
} from 'lucide-react';
import { ExamPaper } from '../types';
import { speakEnglish } from '../services/speechAiService';
import {
  playClickSound,
  playCelebrationFanfare,
  playCorrectSound,
} from '../services/soundEffects';

interface TimedExamPlayerProps {
  exam: ExamPaper;
  bestScore10: number | null;
  onBack: () => void;
  onSubmitExam: (payload: {
    examCode: string;
    examTitle: string;
    score10: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    timeLimitSeconds: number;
  }) => Promise<void>;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const TimedExamPlayer: React.FC<TimedExamPlayerProps> = ({
  exam,
  bestScore10,
  onBack,
  onSubmitExam,
}) => {
  const timeLimitSeconds = exam.durationMinutes * 60;

  const [phase, setPhase] = useState<'intro' | 'testing' | 'review'>('intro');
  const [secondsLeft, setSecondsLeft] = useState<number>(timeLimitSeconds);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [confirmEarlySubmit, setConfirmEarlySubmit] = useState(false);
  const [autoSubmittedByTimeout, setAutoSubmittedByTimeout] = useState(false);
  const [saving, setSaving] = useState(false);
  const [finalStats, setFinalStats] = useState<{
    score10: number;
    correctCount: number;
    durationSeconds: number;
    starsReward: number;
    diamondsReward: number;
  } | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef<boolean>(false);

  const handleFinalizeExam = async (byTimeout = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    let correctCount = 0;
    for (const q of exam.questions) {
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    }

    const totalQ = exam.questions.length;
    const rawScore10 = Math.round(((correctCount / totalQ) * 10) * 10) / 10;
    const elapsed = byTimeout
      ? timeLimitSeconds
      : Math.min(
          timeLimitSeconds,
          Math.max(10, Math.round((Date.now() - startedAtRef.current) / 1000))
        );

    const starsReward = rawScore10 >= 9 ? 6 : rawScore10 >= 7.5 ? 4 : rawScore10 >= 5 ? 3 : 1;
    const diamondsReward = rawScore10 >= 9 ? 70 : rawScore10 >= 7.5 ? 50 : 30;

    setAutoSubmittedByTimeout(byTimeout);
    setFinalStats({
      score10: rawScore10,
      correctCount,
      durationSeconds: elapsed,
      starsReward,
      diamondsReward,
    });
    setPhase('review');
    setConfirmEarlySubmit(false);

    if (rawScore10 >= 7) {
      playCelebrationFanfare();
    } else {
      playCorrectSound(false);
    }

    setSaving(true);
    try {
      await onSubmitExam({
        examCode: exam.examCode,
        examTitle: exam.title,
        score10: rawScore10,
        correctCount,
        totalQuestions: totalQ,
        durationSeconds: elapsed,
        timeLimitSeconds,
      });
    } finally {
      setSaving(false);
    }
  };

  // Keep latest finalize callback in a ref for the countdown timer effect
  const finalizeRef = useRef(handleFinalizeExam);
  finalizeRef.current = handleFinalizeExam;

  useEffect(() => {
    if (phase !== 'testing') return;

    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          finalizeRef.current(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase]);

  const startExamNow = () => {
    playClickSound();
    submittedRef.current = false;
    startedAtRef.current = Date.now();
    setSecondsLeft(timeLimitSeconds);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setFinalStats(null);
    setAutoSubmittedByTimeout(false);
    setConfirmEarlySubmit(false);
    setPhase('testing');
  };

  const currentQuestion = exam.questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const unansweredCount = exam.questions.length - answeredCount;

  const getRankCommentVi = (score10: number) => {
    if (score10 >= 9) return { badge: 'Xuất sắc 🏆', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' };
    if (score10 >= 7.5) return { badge: 'Giỏi 🌟', color: 'text-sky-700 bg-sky-50 border-sky-200' };
    if (score10 >= 5.5) return { badge: 'Khá 👍', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    return { badge: 'Cần ôn tập thêm 💪', color: 'text-rose-700 bg-rose-50 border-rose-200' };
  };

  // ==================== PHASE 1: EXAM LOBBY / INTRO ====================
  if (phase === 'intro') {
    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6 animate-pop">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            onBack();
          }}
          className="btn-3d inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 font-extrabold text-slate-700 hover:border-indigo-400 mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Quay lại Phòng thi
        </button>

        <div className="bg-white rounded-3xl shadow-xl border-4 border-indigo-200 overflow-hidden">
          <div className={`bg-gradient-to-r ${exam.themeGradient} p-6 sm:p-8 text-white`}>
            <span className="inline-block px-3 py-1 rounded-full bg-white/20 text-xs font-extrabold uppercase tracking-wider mb-2">
              Phòng Thi Định Kỳ Có Bấm Giờ • Khối {exam.gradeLevel}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight">{exam.title}</h2>
            <p className="text-white/90 font-semibold text-sm sm:text-base mt-1">{exam.scopeVi}</p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                <div className="text-xs font-bold text-sky-700">Thời gian làm bài</div>
                <div className="text-2xl font-black text-sky-950 mt-1">
                  ⏱️ {exam.durationMinutes} phút
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
                <div className="text-xs font-bold text-indigo-700">Số lượng câu hỏi</div>
                <div className="text-2xl font-black text-indigo-950 mt-1">
                  📝 {exam.questions.length} câu
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-xs font-bold text-amber-800">Điểm cao nhất</div>
                <div className="text-2xl font-black text-amber-900 mt-1">
                  {bestScore10 !== null ? `${bestScore10} / 10` : 'Chưa thi'}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs sm:text-sm space-y-1.5 text-slate-700 font-semibold">
              <div className="font-black text-slate-900 mb-1">📌 Quy chế phòng thi trực tuyến:</div>
              <div>• Đồng hồ đếm ngược sẽ chạy ngay khi bấm bắt đầu và <b>tự động thu bài</b> khi hết giờ.</div>
              <div>• Với câu <b>Nghe hiểu (Listening)</b>, thí sinh được bấm nút nghe câu đọc không giới hạn số lần trong thời gian làm bài.</div>
              <div>• Có thể dùng nút <b>Đánh dấu xem lại (🚩)</b> và chọn số thứ tự câu trên bảng điều hướng để kiểm tra kỹ trước khi nộp bài.</div>
              <div>• Điểm thi tính theo <b>thang điểm 10</b> và lưu trực tiếp lên Sổ liên lạc Giáo viên & Phụ huynh.</div>
            </div>

            <button
              type="button"
              onClick={startExamNow}
              className="btn-3d w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-lg sm:text-xl shadow-lg flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Clock className="w-6 h-6" />
              <span>Bắt đầu làm bài & Tính giờ ngay!</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== PHASE 2: LIVE TIMED TESTING ROOM ====================
  if (phase === 'testing' && currentQuestion) {
    const isUrgent = secondsLeft <= 60;
    const isWarning = secondsLeft <= 180 && secondsLeft > 60;

    return (
      <div className="max-w-5xl mx-auto px-3 sm:px-6 py-4">
        {/* Sticky Exam Timer Header */}
        <div className="sticky top-14 z-20 bg-white/95 backdrop-blur-md rounded-2xl shadow-md border-2 border-indigo-200 px-4 py-3 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-indigo-600 uppercase">
              {exam.title}
            </div>
            <div className="text-xs font-bold text-slate-500">
              Đã làm: <b className="text-slate-800">{answeredCount}/{exam.questions.length}</b> câu
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Countdown Clock */}
            <div
              className={`px-4 py-2 rounded-2xl border-2 font-black text-lg sm:text-xl flex items-center gap-2 ${
                isUrgent
                  ? 'bg-rose-600 border-rose-700 text-white animate-pulse'
                  : isWarning
                  ? 'bg-amber-100 border-amber-400 text-amber-900'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-950'
              }`}
            >
              <Clock className="w-5 h-5" />
              <span>{formatClock(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                playClickSound();
                if (unansweredCount > 0) {
                  setConfirmEarlySubmit(true);
                } else {
                  handleFinalizeExam(false);
                }
              }}
              className="btn-3d px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Nộp bài</span>
            </button>
          </div>
        </div>

        {/* Early Submit Confirmation Modal Banner */}
        {confirmEarlySubmit && (
          <div className="mb-5 p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pop">
            <div className="flex items-center gap-2.5 text-amber-950 text-sm font-bold">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <span>
                Bạn vẫn còn <b>{unansweredCount} câu chưa chọn đáp án</b> và thời gian vẫn còn{' '}
                <b>{formatClock(secondsLeft)}</b>. Bạn có chắc chắn muốn nộp bài ngay không?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmEarlySubmit(false)}
                className="px-4 py-2 rounded-xl bg-white border border-amber-300 font-extrabold text-xs text-slate-700 cursor-pointer"
              >
                Làm tiếp
              </button>
              <button
                type="button"
                onClick={() => handleFinalizeExam(false)}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-xs cursor-pointer"
              >
                Vẫn nộp bài
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Main Question Area */}
          <div className="lg:col-span-8 bg-white rounded-3xl shadow-lg border-3 border-slate-200 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
                  {currentQuestion.sectionLabelVi}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setFlagged((prev) => ({
                    ...prev,
                    [currentQuestion.id]: !prev[currentQuestion.id],
                  }));
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  flagged[currentQuestion.id]
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{flagged[currentQuestion.id] ? 'Đã đánh dấu xem lại' : 'Đánh dấu xem lại'}</span>
              </button>
            </div>

            {/* Optional Audio Prompt for Listening Section */}
            {currentQuestion.audioText && (
              <div className="mb-5 p-4 rounded-2xl bg-violet-50 border-2 border-violet-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs sm:text-sm font-extrabold text-violet-900">
                  🎧 Bấm nút để nghe đoạn băng cho câu hỏi này:
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentQuestion.audioText!, false)}
                    className="btn-3d px-4 py-2 rounded-xl bg-violet-600 text-white font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" /> Nghe chuẩn
                  </button>
                  <button
                    type="button"
                    onClick={() => speakEnglish(currentQuestion.audioText!, true)}
                    className="btn-3d px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-extrabold text-xs sm:text-sm flex items-center gap-1 cursor-pointer"
                  >
                    <Turtle className="w-4 h-4" /> Chậm
                  </button>
                </div>
              </div>
            )}

            {/* Optional Reading Passage Box */}
            {currentQuestion.readingPassage && (
              <div className="mb-5 p-4 rounded-2xl bg-teal-50/60 border-2 border-teal-200">
                <div className="flex items-center gap-1.5 text-xs font-black text-teal-800 uppercase mb-1.5">
                  <BookOpen className="w-4 h-4" /> Đoạn văn đọc hiểu:
                </div>
                <p className="text-sm sm:text-base font-semibold text-slate-700 leading-relaxed">
                  {currentQuestion.readingPassage}
                </p>
              </div>
            )}

            {/* Question Stem */}
            <div className="mb-5">
              <div className="text-xs font-black text-slate-400 uppercase mb-1">
                Câu hỏi {currentIdx + 1} / {exam.questions.length}
              </div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                {currentQuestion.question}
              </h3>
            </div>

            {/* 4 Options */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const selected = answers[currentQuestion.id] === idx;
                const letter = ['A', 'B', 'C', 'D'][idx] || '';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setAnswers((prev) => ({ ...prev, [currentQuestion.id]: idx }));
                    }}
                    className={`btn-3d w-full p-4 rounded-2xl border-2 text-left font-extrabold text-sm sm:text-base flex items-center gap-3 transition-all cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-xs'
                        : 'border-slate-200 hover:border-indigo-300 bg-slate-50/50 text-slate-800'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${
                        selected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {letter}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Prev / Next */}
            <div className="flex items-center justify-between mt-7 pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => {
                  playClickSound();
                  setCurrentIdx((i) => Math.max(0, i - 1));
                }}
                className="btn-3d px-4 py-2.5 rounded-xl border-2 border-slate-200 font-extrabold text-sm text-slate-600 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Câu trước
              </button>

              {currentIdx + 1 < exam.questions.length ? (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setCurrentIdx((i) => i + 1);
                  }}
                  className="btn-3d px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm flex items-center gap-1 cursor-pointer"
                >
                  Câu tiếp theo <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    if (unansweredCount > 0) setConfirmEarlySubmit(true);
                    else handleFinalizeExam(false);
                  }}
                  className="btn-3d px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" /> Hoàn thành & Nộp bài
                </button>
              )}
            </div>
          </div>

          {/* Right Palette: Question Navigator */}
          <div className="lg:col-span-4 bg-white rounded-3xl shadow-md border-2 border-slate-200 p-5 h-fit">
            <h4 className="font-black text-slate-800 text-sm mb-3">
              🧭 Bảng điều hướng câu hỏi
            </h4>
            <div className="grid grid-cols-5 gap-2 mb-4">
              {exam.questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = answers[q.id] !== undefined;
                const isFlagged = Boolean(flagged[q.id]);

                let cls = 'bg-slate-100 text-slate-600 border-slate-200';
                if (isAnswered) cls = 'bg-emerald-500 text-white border-emerald-600';
                if (isFlagged) cls = 'bg-amber-400 text-amber-950 border-amber-500';

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setCurrentIdx(idx);
                    }}
                    className={`h-10 rounded-xl border-2 font-black text-sm flex items-center justify-center transition-all cursor-pointer ${cls} ${
                      isCurrent ? 'ring-3 ring-indigo-400 scale-105' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 text-xs font-bold text-slate-500 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-emerald-500 inline-block" /> Đã chọn đáp án ({answeredCount})
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-amber-400 inline-block" /> Đánh dấu xem lại
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-slate-200 inline-block" /> Chưa làm ({unansweredCount})
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== PHASE 3: SCORE REPORT & DETAILED ANSWER KEY ====================
  const rankInfo = getRankCommentVi(finalStats?.score10 || 0);

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-6 animate-pop">
      {/* Score Certificate Card */}
      <div className="bg-white rounded-3xl shadow-xl border-4 border-amber-300 p-6 sm:p-8 text-center">
        {autoSubmittedByTimeout && (
          <div className="mb-3 inline-block px-3.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
            ⏰ Hết giờ làm bài — Hệ thống đã tự động thu bài
          </div>
        )}

        <div className="text-5xl mb-2">🎓</div>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-800">{exam.title}</h2>

        <div className="my-5 flex flex-col items-center">
          <div className="text-5xl sm:text-6xl font-black text-indigo-700">
            {finalStats?.score10} <span className="text-2xl text-slate-400">/ 10 điểm</span>
          </div>
          <span
            className={`mt-2 px-4 py-1 rounded-full border text-sm font-black ${rankInfo.color}`}
          >
            Xếp loại: {rankInfo.badge}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto mb-6">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-xs font-bold text-emerald-700">Số câu đúng</div>
            <div className="text-xl font-black text-emerald-950">
              {finalStats?.correctCount} / {exam.questions.length}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200">
            <div className="text-xs font-bold text-sky-700">Thời gian hoàn thành</div>
            <div className="text-xl font-black text-sky-950">
              {formatClock(finalStats?.durationSeconds || 0)}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-xs font-bold text-amber-800">Sao thưởng</div>
            <div className="text-xl font-black text-amber-900">+{finalStats?.starsReward} ⭐</div>
          </div>
          <div className="p-3 rounded-2xl bg-pink-50 border border-pink-200">
            <div className="text-xs font-bold text-pink-700">Kim cương</div>
            <div className="text-xl font-black text-pink-900">+{finalStats?.diamondsReward} 💎</div>
          </div>
        </div>

        {saving && (
          <p className="text-xs font-bold text-slate-400 mb-4">
            Đang lưu bảng điểm định kỳ lên đám mây Supabase...
          </p>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startExamNow}
            className="btn-3d px-6 py-3 rounded-2xl border-2 border-indigo-200 bg-indigo-50 text-indigo-800 font-extrabold flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Thi lại đề này
          </button>
          <button
            type="button"
            onClick={() => {
              playClickSound();
              onBack();
            }}
            className="btn-3d px-7 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-extrabold shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Award className="w-5 h-5" /> Về danh sách Đề kiểm tra
          </button>
        </div>
      </div>

      {/* Detailed Question-by-Question Answer Key */}
      <div className="bg-white rounded-3xl shadow-md border border-slate-200 p-5 sm:p-7 space-y-4">
        <h3 className="text-lg sm:text-xl font-black text-slate-800">
          📖 Chi tiết Đáp án & Lời giải từng câu
        </h3>

        {exam.questions.map((q, idx) => {
          const userPick = answers[q.id];
          const isCorrect = userPick === q.correctIndex;
          return (
            <div
              key={q.id}
              className={`p-4 rounded-2xl border-2 ${
                isCorrect
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : 'border-rose-200 bg-rose-50/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="font-black text-slate-800 text-sm sm:text-base">
                  Câu {idx + 1}: {q.question}
                </div>
                {isCorrect ? (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Đúng
                  </span>
                ) : (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">
                    <XCircle className="w-3.5 h-3.5" /> {userPick === undefined ? 'Bỏ trống' : 'Sai'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-2 text-xs sm:text-sm font-bold">
                {q.options.map((opt, optIdx) => {
                  const letter = ['A', 'B', 'C', 'D'][optIdx] || '';
                  const isRightOpt = optIdx === q.correctIndex;
                  const isWrongUserOpt = optIdx === userPick && !isRightOpt;
                  return (
                    <div
                      key={optIdx}
                      className={`px-3 py-2 rounded-xl border ${
                        isRightOpt
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-950 font-black'
                          : isWrongUserOpt
                          ? 'bg-rose-100 border-rose-400 text-rose-900 line-through'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {letter}. {opt}
                    </div>
                  );
                })}
              </div>

              <div className="text-xs font-bold text-slate-700 bg-white/90 px-3 py-2 rounded-xl border border-slate-200/80 mt-2">
                💡 <b>Giải thích:</b> {q.explanationVi}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
