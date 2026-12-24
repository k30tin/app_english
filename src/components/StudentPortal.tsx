import React, { useState, useEffect, useCallback } from 'react';
import {
  LogOut,
  Volume2,
  VolumeX,
  Trophy,
  Award,
  Lock,
  Play,
  Flame,
  BookOpen,
  Clock,
  FileCheck2,
} from 'lucide-react';
import { supabase, invokeSchoolPortal } from '../lib/supabase';
import {
  ExamPaper,
  ExamResultRecord,
  GradeLevel,
  PetType,
  SkillType,
  StudentRecord,
  UnitCurriculum,
  UnitProgressRecord,
  VirtualPetRecord,
} from '../types';
import { getCurriculumByGrade } from '../data/curriculum';
import { getExamsByGrade } from '../data/exams';
import { BADGE_CATALOG } from '../data/badges';
import { VirtualPetCard, getPetVisual, getTeenRankTier } from './VirtualPetCard';
import { LessonPlayer } from './LessonPlayer';
import { TimedExamPlayer } from './TimedExamPlayer';
import {
  isSoundEnabled,
  toggleSoundEnabled,
  playClickSound,
} from '../services/soundEffects';
import { speakEnglish } from '../services/speechAiService';

interface StudentPortalProps {
  userId: string;
  accessToken: string;
  onSignOut: () => void;
}

interface LeaderboardEntry {
  rank: number;
  student_code: string;
  full_name: string;
  avatar_emoji: string;
  stars: number;
  diamonds: number;
  streak_days: number;
  pet: { pet_type: PetType; pet_name: string; level: number };
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  userId,
  accessToken,
  onSignOut,
}) => {
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [pet, setPet] = useState<VirtualPetRecord | null>(null);
  const [progressMap, setProgressMap] = useState<Record<number, UnitProgressRecord>>({});
  const [earnedBadges, setEarnedBadges] = useState<Set<string>>(new Set());
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedVolume, setSelectedVolume] = useState<1 | 2>(1);
  const [studySection, setStudySection] = useState<'units' | 'exams'>('units');
  const [examResults, setExamResults] = useState<ExamResultRecord[]>([]);
  const [activeExam, setActiveExam] = useState<ExamPaper | null>(null);
  const [activeLesson, setActiveLesson] = useState<{
    unit: UnitCurriculum;
    skill: SkillType;
  } | null>(null);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [newBadgeToast, setNewBadgeToast] = useState<string | null>(null);

  const fetchStudentData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: st } = await supabase
        .from('students')
        .select('*')
        .eq('student_user_id', userId)
        .maybeSingle();

      if (!st) {
        setLoading(false);
        return;
      }
      const stRecord = st as StudentRecord;
      setStudent(stRecord);
      const isG7 = stRecord.grade_level === 7;

      const [{ data: petRow }, { data: progRows }, { data: badgeRows }, { data: examRows }, lbRes] =
        await Promise.all([
          supabase.from('virtual_pets').select('*').eq('student_id', st.id).maybeSingle(),
          supabase.from('unit_progress').select('*').eq('student_id', st.id),
          supabase.from('student_badges').select('badge_code').eq('student_id', st.id),
          supabase
            .from('exam_results')
            .select('*')
            .eq('student_id', st.id)
            .order('created_at', { ascending: false }),
          invokeSchoolPortal<{ leaderboard: LeaderboardEntry[] }>(
            { action: 'class_leaderboard', class_id: st.class_id },
            accessToken
          ).catch(() => ({ leaderboard: [] })),
        ]);

      if (petRow) {
        setPet(petRow as VirtualPetRecord);
      } else {
        const defaultPet: VirtualPetRecord = {
          student_id: st.id,
          student_user_id: st.student_user_id,
          teacher_user_id: st.teacher_user_id,
          pet_type: isG7 ? 'owl' : 'dragon',
          pet_name: isG7 ? 'Cú Học Bá' : 'Rồng Nhỏ',
          level: 1,
          exp: 0,
          hunger: 85,
          happiness: 90,
          equipped_hat: 'none',
          unlocked_items: ['apple'],
        };
        const { data: insertedPet } = await supabase
          .from('virtual_pets')
          .insert(defaultPet)
          .select('*')
          .maybeSingle();
        setPet((insertedPet as VirtualPetRecord) || defaultPet);
      }

      const pMap: Record<number, UnitProgressRecord> = {};
      for (const row of (progRows || []) as UnitProgressRecord[]) {
        pMap[row.unit_number] = row;
      }
      setProgressMap(pMap);

      setEarnedBadges(new Set((badgeRows || []).map((b: { badge_code: string }) => b.badge_code)));
      setExamResults((examRows || []) as ExamResultRecord[]);
      setLeaderboard(lbRes.leaderboard || []);
    } finally {
      setLoading(false);
    }
  }, [userId, accessToken]);

  useEffect(() => {
    fetchStudentData();
  }, [fetchStudentData]);

  const awardBadgeIfNew = async (badgeCode: string, st: StudentRecord) => {
    if (earnedBadges.has(badgeCode)) return;
    const { error } = await supabase.from('student_badges').insert({
      student_id: st.id,
      student_user_id: st.student_user_id,
      teacher_user_id: st.teacher_user_id,
      badge_code: badgeCode,
    });
    if (!error) {
      setEarnedBadges((prev) => new Set([...prev, badgeCode]));
      const found = BADGE_CATALOG.find((b) => b.code === badgeCode);
      if (found) setNewBadgeToast(`${found.emoji} Mở khóa huy hiệu mới: ${found.title}!`);
      window.setTimeout(() => setNewBadgeToast(null), 4500);
    }
  };

  const handleUpdatePet = async (nextPet: VirtualPetRecord, diamondDelta: number) => {
    if (!student) return;
    const nextDiamonds = Math.max(0, student.diamonds + diamondDelta);

    await Promise.all([
      supabase
        .from('virtual_pets')
        .update({
          pet_type: nextPet.pet_type,
          pet_name: nextPet.pet_name,
          level: nextPet.level,
          exp: nextPet.exp,
          hunger: nextPet.hunger,
          happiness: nextPet.happiness,
          equipped_hat: nextPet.equipped_hat,
          unlocked_items: nextPet.unlocked_items,
          updated_at: new Date().toISOString(),
        })
        .eq('student_id', student.id),
      diamondDelta !== 0
        ? supabase.from('students').update({ diamonds: nextDiamonds }).eq('id', student.id)
        : Promise.resolve(),
    ]);

    setPet(nextPet);
    setStudent((prev) => (prev ? { ...prev, diamonds: nextDiamonds } : prev));

    if (nextPet.level >= 3) {
      await awardBadgeIfNew('pet_caretaker', student);
    }
  };

  const handleFinishSkill = async (result: {
    unitNumber: number;
    skillType: SkillType;
    score: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
  }) => {
    if (!student) return;
    const isG7 = student.grade_level === 7;

    const existing = progressMap[result.unitNumber];
    const prevVocab = existing?.vocab_score || 0;
    const prevGrammar = existing?.grammar_score || 0;
    const prevListen = existing?.listening_score || 0;
    const prevReading = existing?.reading_score || 0;
    const prevSentence = existing?.sentence_score || 0;
    const prevSpeaking = existing?.speaking_score || 0;

    const nextVocab = result.skillType === 'vocabulary' ? Math.max(prevVocab, result.score) : prevVocab;
    const nextGrammar = result.skillType === 'grammar' ? Math.max(prevGrammar, result.score) : prevGrammar;
    const nextListen = result.skillType === 'listening' ? Math.max(prevListen, result.score) : prevListen;
    const nextReading = result.skillType === 'reading' ? Math.max(prevReading, result.score) : prevReading;
    const nextSentence = result.skillType === 'sentence' ? Math.max(prevSentence, result.score) : prevSentence;
    const nextSpeaking = result.skillType === 'speaking' ? Math.max(prevSpeaking, result.score) : prevSpeaking;

    const scoreToStars = (s: number) => (s >= 90 ? 3 : s >= 70 ? 2 : s > 0 ? 1 : 0);
    const nextUnitStars = isG7
      ? scoreToStars(nextVocab) +
        scoreToStars(nextGrammar) +
        scoreToStars(nextListen) +
        scoreToStars(nextReading) +
        scoreToStars(nextSentence) +
        scoreToStars(nextSpeaking)
      : scoreToStars(nextVocab) +
        scoreToStars(nextListen) +
        scoreToStars(nextSentence) +
        scoreToStars(nextSpeaking);

    const prevUnitStars = existing?.stars_earned || 0;
    const starDiff = Math.max(1, nextUnitStars - prevUnitStars);
    const diamondReward = (result.score >= 90 ? 30 : 20) + (result.score === 100 ? 10 : 0);

    const prevSkills = Array.isArray(existing?.completed_skills) ? existing.completed_skills : [];
    const nextCompletedSkills = Array.from(new Set([...prevSkills, result.skillType])) as SkillType[];

    const upsertedRow: UnitProgressRecord = {
      student_id: student.id,
      student_user_id: student.student_user_id,
      teacher_user_id: student.teacher_user_id,
      unit_number: result.unitNumber,
      vocab_score: nextVocab,
      grammar_score: nextGrammar,
      listening_score: nextListen,
      reading_score: nextReading,
      sentence_score: nextSentence,
      speaking_score: nextSpeaking,
      stars_earned: nextUnitStars,
      completed_skills: nextCompletedSkills,
      study_seconds: (existing?.study_seconds || 0) + result.durationSeconds,
      last_studied_at: new Date().toISOString(),
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    const nextStreak =
      student.last_active_date === todayStr
        ? Math.max(1, student.streak_days)
        : student.streak_days + 1;

    const nextTotalStars = student.stars + starDiff;
    const nextTotalDiamonds = student.diamonds + diamondReward;
    const nextTotalSeconds = student.total_study_seconds + result.durationSeconds;

    await Promise.all([
      supabase.from('unit_progress').upsert(upsertedRow, { onConflict: 'student_id,unit_number' }),
      supabase.from('skill_attempts').insert({
        student_id: student.id,
        student_user_id: student.student_user_id,
        teacher_user_id: student.teacher_user_id,
        unit_number: result.unitNumber,
        skill_type: result.skillType,
        score: result.score,
        correct_count: result.correctCount,
        total_questions: result.totalQuestions,
        duration_seconds: result.durationSeconds,
      }),
      supabase
        .from('students')
        .update({
          stars: nextTotalStars,
          diamonds: nextTotalDiamonds,
          streak_days: nextStreak,
          last_active_date: todayStr,
          total_study_seconds: nextTotalSeconds,
        })
        .eq('id', student.id),
    ]);

    if (pet) {
      let pExp = pet.exp + 25;
      let pLvl = pet.level;
      while (pExp >= pLvl * 100) {
        pExp -= pLvl * 100;
        pLvl += 1;
      }
      const updatedPet = {
        ...pet,
        level: pLvl,
        exp: pExp,
        happiness: Math.min(100, pet.happiness + 8),
      };
      await supabase
        .from('virtual_pets')
        .update({ level: pLvl, exp: pExp, happiness: updatedPet.happiness })
        .eq('student_id', student.id);
      setPet(updatedPet);
    }

    setProgressMap((prev) => ({ ...prev, [result.unitNumber]: upsertedRow }));
    setStudent((prev) =>
      prev
        ? {
            ...prev,
            stars: nextTotalStars,
            diamonds: nextTotalDiamonds,
            streak_days: nextStreak,
            last_active_date: todayStr,
            total_study_seconds: nextTotalSeconds,
          }
        : prev
    );

    await awardBadgeIfNew('first_lesson', student);
    if (result.skillType === 'vocabulary' && result.score >= 90) await awardBadgeIfNew('vocab_master', student);
    if (result.skillType === 'grammar' && result.score >= 90) await awardBadgeIfNew('grammar_champion', student);
    if (result.skillType === 'listening' && result.score >= 90) await awardBadgeIfNew('listening_hero', student);
    if (result.skillType === 'reading' && result.score >= 90) await awardBadgeIfNew('reading_scholar', student);
    if (result.skillType === 'sentence' && result.score >= 90) await awardBadgeIfNew('sentence_builder', student);
    if (result.skillType === 'speaking' && result.score >= 85) await awardBadgeIfNew('pronunciation_star', student);
    const targetSkillCount = isG7 ? 6 : 4;
    if (nextCompletedSkills.length >= targetSkillCount) await awardBadgeIfNew('unit_finisher', student);
  };

  const handleSubmitExam = async (payload: {
    examCode: string;
    examTitle: string;
    score10: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    timeLimitSeconds: number;
  }) => {
    if (!student) return;
    const gLevel: GradeLevel = student.grade_level === 7 ? 7 : 4;
    const starsReward =
      payload.score10 >= 9 ? 6 : payload.score10 >= 7.5 ? 4 : payload.score10 >= 5 ? 3 : 1;
    const diamondsReward =
      payload.score10 >= 9 ? 70 : payload.score10 >= 7.5 ? 50 : 30;

    const todayStr = new Date().toISOString().slice(0, 10);
    const nextStreak =
      student.last_active_date === todayStr
        ? Math.max(1, student.streak_days)
        : student.streak_days + 1;

    const nextStars = student.stars + starsReward;
    const nextDiamonds = student.diamonds + diamondsReward;
    const nextSeconds = student.total_study_seconds + payload.durationSeconds;

    const [{ data: insertedExam }] = await Promise.all([
      supabase
        .from('exam_results')
        .insert({
          student_id: student.id,
          student_user_id: student.student_user_id,
          teacher_user_id: student.teacher_user_id,
          grade_level: gLevel,
          exam_code: payload.examCode,
          exam_title: payload.examTitle,
          score_10: payload.score10,
          correct_count: payload.correctCount,
          total_questions: payload.totalQuestions,
          duration_seconds: payload.durationSeconds,
          time_limit_seconds: payload.timeLimitSeconds,
        })
        .select('*')
        .maybeSingle(),
      supabase
        .from('students')
        .update({
          stars: nextStars,
          diamonds: nextDiamonds,
          streak_days: nextStreak,
          last_active_date: todayStr,
          total_study_seconds: nextSeconds,
        })
        .eq('id', student.id),
    ]);

    if (insertedExam) {
      setExamResults((prev) => [insertedExam as ExamResultRecord, ...prev]);
    }
    setStudent((prev) =>
      prev
        ? {
            ...prev,
            stars: nextStars,
            diamonds: nextDiamonds,
            streak_days: nextStreak,
            last_active_date: todayStr,
            total_study_seconds: nextSeconds,
          }
        : prev
    );

    if (pet) {
      let pExp = pet.exp + 45;
      let pLvl = pet.level;
      while (pExp >= pLvl * 100) {
        pExp -= pLvl * 100;
        pLvl += 1;
      }
      const updatedPet = { ...pet, level: pLvl, exp: pExp };
      await supabase
        .from('virtual_pets')
        .update({ level: pLvl, exp: pExp })
        .eq('student_id', student.id);
      setPet(updatedPet);
    }

    if (payload.score10 >= 9.0) {
      await awardBadgeIfNew('exam_ace', student);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-sky-50">
        <div className="text-6xl animate-float mb-3">🦉</div>
        <p className="text-lg font-extrabold text-indigo-800">Đang tải không gian học tập...</p>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-bold text-slate-700 mb-4">Không tìm thấy hồ sơ học sinh.</p>
        <button
          type="button"
          onClick={onSignOut}
          className="px-6 py-3 rounded-2xl bg-sky-500 text-white font-extrabold cursor-pointer"
        >
          Quay lại trang đăng nhập
        </button>
      </div>
    );
  }

  const gradeLevel: GradeLevel = student.grade_level === 7 ? 7 : 4;
  const isG7 = gradeLevel === 7;
  const allUnits = getCurriculumByGrade(gradeLevel);
  const allExams = getExamsByGrade(gradeLevel);
  const unitsInVolume = allUnits.filter((u) => u.bookVolume === selectedVolume);
  const maxStarsPerUnit = isG7 ? 18 : 12;
  const rankTier = getTeenRankTier(student.stars);

  return (
    <div
      className={`min-h-screen pb-12 ${
        isG7
          ? 'bg-gradient-to-b from-indigo-100/70 via-slate-50 to-cyan-50/40'
          : 'bg-gradient-to-b from-sky-100/80 via-sky-50 to-amber-50/50'
      }`}
    >
      {newBadgeToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-gradient-to-r from-amber-500 to-orange-500 text-white px-5 py-3.5 rounded-2xl shadow-2xl font-extrabold text-sm sm:text-base animate-pop">
          {newBadgeToast}
        </div>
      )}

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b-2 border-slate-200/80 shadow-2xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-3xl sm:text-4xl">{student.avatar_emoji}</span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-800 text-base sm:text-lg leading-tight">
                  {student.full_name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    isG7
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-sky-100 text-sky-800'
                  }`}
                >
                  {isG7 ? `Khối 7 • ${rankTier.icon} ${rankTier.title}` : 'Khối 4 Tiểu học'}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-500">
                Lớp {student.class_code} • Mã HS: {student.student_code}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="px-3 py-1.5 rounded-2xl bg-amber-50 border border-amber-200 font-black text-amber-800 text-xs sm:text-sm flex items-center gap-1">
              <span>⭐</span>
              <span>{student.stars}</span>
            </div>
            <div className="px-3 py-1.5 rounded-2xl bg-sky-50 border border-sky-200 font-black text-sky-800 text-xs sm:text-sm flex items-center gap-1">
              <span>💎</span>
              <span>{student.diamonds}</span>
            </div>
            <div
              className="hidden sm:flex px-3 py-1.5 rounded-2xl bg-orange-50 border border-orange-200 font-black text-orange-700 text-sm items-center gap-1"
              title="Chuỗi ngày giữ lửa"
            >
              <Flame className="w-4 h-4 fill-orange-500 text-orange-500" />
              <span>{Math.max(1, student.streak_days)} ngày</span>
            </div>

            <button
              type="button"
              onClick={() => setSoundOn(toggleSoundEnabled())}
              title={soundOn ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Thoát</span>
            </button>
          </div>
        </div>
      </header>

      {activeExam ? (
        <TimedExamPlayer
          exam={activeExam}
          bestScore10={(() => {
            const matching = examResults.filter((r) => r.exam_code === activeExam.examCode);
            return matching.length > 0
              ? Math.max(...matching.map((m) => Number(m.score_10)))
              : null;
          })()}
          onBack={() => {
            setActiveExam(null);
            fetchStudentData();
          }}
          onSubmitExam={handleSubmitExam}
        />
      ) : activeLesson ? (
        <LessonPlayer
          unit={activeLesson.unit}
          initialSkill={activeLesson.skill}
          onBack={() => {
            setActiveLesson(null);
            fetchStudentData();
          }}
          onFinishSkill={handleFinishSkill}
        />
      ) : (
        <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN: MODE SWITCHER (UNITS vs TIMED EXAMS) */}
          <div className="lg:col-span-8 space-y-5">
            {/* Top Mode Switcher Tabs */}
            <div className="grid grid-cols-2 gap-2.5 bg-white p-2 rounded-3xl shadow-xs border-2 border-slate-100">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setStudySection('units');
                }}
                className={`btn-3d py-3 px-4 rounded-2xl font-black text-xs sm:text-base flex items-center justify-center gap-2 cursor-pointer ${
                  studySection === 'units'
                    ? isG7
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-sky-500 text-white shadow-md'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <BookOpen className="w-5 h-5 shrink-0" />
                <span>📚 Bài học theo Unit ({allUnits.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setStudySection('exams');
                }}
                className={`btn-3d py-3 px-4 rounded-2xl font-black text-xs sm:text-base flex items-center justify-center gap-2 cursor-pointer ${
                  studySection === 'exams'
                    ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-md'
                    : 'text-slate-600 hover:bg-amber-50/60'
                }`}
              >
                <Clock className="w-5 h-5 shrink-0" />
                <span>⏱️ Đề Thi Giữa Kỳ & Học Kỳ (4 đề)</span>
              </button>
            </div>

            {studySection === 'exams' ? (
              <div className="space-y-4 animate-pop">
                <div className="bg-gradient-to-r from-rose-50 via-amber-50 to-sky-50 p-4 sm:p-5 rounded-3xl border-2 border-amber-200 flex items-start gap-3">
                  <FileCheck2 className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-800">
                      Phòng Kiểm Tra Định Kỳ Bấm Giờ — Khối {gradeLevel}
                    </h2>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-0.5">
                      Bộ 4 đề chuẩn cấu trúc kiểm tra trên trường (Nghe hiểu • Ngữ âm • Từ vựng & Ngữ pháp • Đọc hiểu). Đạt từ <b>9.0/10 điểm</b> để mở khóa huy hiệu <b>🥇 Thủ Khoa Phòng Thi</b>!
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {allExams.map((ex) => {
                    const attempts = examResults.filter((r) => r.exam_code === ex.examCode);
                    const best =
                      attempts.length > 0
                        ? Math.max(...attempts.map((a) => Number(a.score_10)))
                        : null;

                    return (
                      <div
                        key={ex.examCode}
                        className="bg-white rounded-3xl shadow-md border-3 border-slate-200 hover:border-indigo-400 overflow-hidden flex flex-col justify-between transition-all"
                      >
                        <div>
                          <div className={`bg-gradient-to-r ${ex.themeGradient} p-4 text-white`}>
                            <div className="flex items-center justify-between text-xs font-extrabold uppercase mb-1">
                              <span>
                                Học kỳ {ex.semester} • {ex.examType === 'midterm' ? 'Giữa kỳ' : 'Cuối kỳ'}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-white/20">
                                ⏱️ {ex.durationMinutes} phút
                              </span>
                            </div>
                            <h3 className="text-lg font-black leading-snug">{ex.title}</h3>
                          </div>

                          <div className="p-4 space-y-3">
                            <p className="text-xs font-bold text-slate-600 leading-relaxed">
                              {ex.scopeVi}
                            </p>
                            <div className="flex items-center justify-between text-xs font-extrabold bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                              <span className="text-slate-500">📝 {ex.questions.length} câu hỏi</span>
                              {best !== null ? (
                                <span className="text-emerald-700">
                                  🏆 Cao nhất: {best}/10đ ({attempts.length} lượt)
                                </span>
                              ) : (
                                <span className="text-amber-600">Chưa làm bài</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4">
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setActiveExam(ex);
                            }}
                            className="btn-3d w-full py-3 rounded-2xl bg-slate-900 hover:bg-indigo-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Clock className="w-4 h-4" />
                            <span>{best !== null ? 'Vào thi lại nâng điểm' : 'Vào phòng thi bấm giờ'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
            <div className="bg-white p-3.5 rounded-3xl shadow-xs border-2 border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BookOpen className={`w-6 h-6 ${isG7 ? 'text-indigo-600' : 'text-sky-600'}`} />
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-slate-800">
                    {isG7
                      ? 'Lộ Trình 12 Unit — Tiếng Anh 7 Global Success'
                      : 'Bản Đồ 20 Unit — Tiếng Anh 4 Global Success'}
                  </h2>
                  <p className="text-xs font-bold text-slate-500">
                    {isG7
                      ? '6 kỹ năng mỗi bài: Từ vựng • Ngữ pháp • Nghe • Đọc hiểu • Viết câu • Luyện nói'
                      : 'Hoàn thành 4 kỹ năng mỗi bài để tích Sao & Kim cương nuôi Thú cưng!'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1.5 rounded-2xl w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setSelectedVolume(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer ${
                    selectedVolume === 1
                      ? isG7
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-sky-500 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white/60'
                  }`}
                >
                  {isG7 ? '📘 Học kỳ 1 (U1–U6)' : '📘 Tập 1 (U1–U10)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setSelectedVolume(2);
                  }}
                  className={`px-3.5 py-2 rounded-xl font-extrabold text-xs sm:text-sm cursor-pointer ${
                    selectedVolume === 2
                      ? isG7
                        ? 'bg-violet-600 text-white shadow-2xs'
                        : 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-white/60'
                  }`}
                >
                  {isG7 ? '📙 Học kỳ 2 (U7–U12)' : '📙 Tập 2 (U11–U20)'}
                </button>
              </div>
            </div>

            {/* Unit Cards */}
            <div className="space-y-4">
              {unitsInVolume.map((unit) => {
                const prog = progressMap[unit.unitNumber];
                const starsEarned = prog?.stars_earned || 0;

                const skillButtons = isG7
                  ? ([
                      {
                        key: 'vocabulary' as SkillType,
                        label: 'Từ vựng',
                        emoji: '🃏',
                        score: prog?.vocab_score || 0,
                        border: 'border-sky-200 hover:border-sky-400 bg-sky-50/40',
                      },
                      {
                        key: 'grammar' as SkillType,
                        label: 'Ngữ pháp',
                        emoji: '⚡',
                        score: prog?.grammar_score || 0,
                        border: 'border-indigo-200 hover:border-indigo-400 bg-indigo-50/40',
                      },
                      {
                        key: 'listening' as SkillType,
                        label: 'Nghe hiểu',
                        emoji: '🎧',
                        score: prog?.listening_score || 0,
                        border: 'border-violet-200 hover:border-violet-400 bg-violet-50/40',
                      },
                      {
                        key: 'reading' as SkillType,
                        label: 'Đọc hiểu',
                        emoji: '📖',
                        score: prog?.reading_score || 0,
                        border: 'border-teal-200 hover:border-teal-400 bg-teal-50/40',
                      },
                      {
                        key: 'sentence' as SkillType,
                        label: 'Viết câu',
                        emoji: '🧩',
                        score: prog?.sentence_score || 0,
                        border: 'border-amber-200 hover:border-amber-400 bg-amber-50/40',
                      },
                      {
                        key: 'speaking' as SkillType,
                        label: 'Luyện nói',
                        emoji: '🎤',
                        score: prog?.speaking_score || 0,
                        border: 'border-rose-200 hover:border-rose-400 bg-rose-50/40',
                      },
                    ] as const)
                  : ([
                      {
                        key: 'vocabulary' as SkillType,
                        label: 'Từ vựng',
                        emoji: '🃏',
                        score: prog?.vocab_score || 0,
                        border: 'border-sky-200 hover:border-sky-400 bg-sky-50/40',
                      },
                      {
                        key: 'listening' as SkillType,
                        label: 'Nghe hiểu',
                        emoji: '🎧',
                        score: prog?.listening_score || 0,
                        border: 'border-violet-200 hover:border-violet-400 bg-violet-50/40',
                      },
                      {
                        key: 'sentence' as SkillType,
                        label: 'Mẫu câu',
                        emoji: '🧩',
                        score: prog?.sentence_score || 0,
                        border: 'border-amber-200 hover:border-amber-400 bg-amber-50/40',
                      },
                      {
                        key: 'speaking' as SkillType,
                        label: 'Luyện nói',
                        emoji: '🎤',
                        score: prog?.speaking_score || 0,
                        border: 'border-rose-200 hover:border-rose-400 bg-rose-50/40',
                      },
                    ] as const);

                return (
                  <div
                    key={unit.unitNumber}
                    className={`bg-white rounded-3xl border-3 transition-all overflow-hidden ${
                      isG7
                        ? 'border-indigo-100 shadow-md hover:border-indigo-300'
                        : 'border-sky-200 shadow-md hover:border-sky-400'
                    }`}
                  >
                    <div
                      className={`bg-gradient-to-r ${unit.themeGradient} px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-3xl shadow-inner">
                          {unit.topicEmoji}
                        </div>
                        <div>
                          <div className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                            Unit {unit.unitNumber} • {isG7 ? `Học kỳ ${unit.bookVolume}` : `Tập ${unit.bookVolume}`}
                          </div>
                          <h3 className="text-xl sm:text-2xl font-black leading-tight">
                            {unit.titleEn}
                          </h3>
                          <p className="text-xs sm:text-sm font-bold text-white/90">
                            {unit.titleVi}
                          </p>
                        </div>
                      </div>

                      {unit.isUnlockedInMvp ? (
                        <div className="flex items-center gap-2">
                          <div className="px-3.5 py-1.5 rounded-2xl bg-white/20 backdrop-blur-xs font-black text-sm">
                            ⭐ {starsEarned} / {maxStarsPerUnit}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              playClickSound();
                              setActiveLesson({ unit, skill: 'vocabulary' });
                            }}
                            className="btn-3d px-5 py-2.5 rounded-2xl bg-white text-slate-900 font-black text-sm shadow-md flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-emerald-500 text-emerald-500" />
                            <span>Vào học</span>
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl bg-black/20 text-white text-xs font-extrabold">
                          <Lock className="w-3.5 h-3.5" /> Sắp mở khóa
                        </span>
                      )}
                    </div>

                    <div className="p-4 sm:p-5">
                      <div className="mb-3 flex flex-wrap gap-2">
                        {unit.keyPatterns.map((pat, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => speakEnglish(pat.replace(/—/g, '. '))}
                            className="text-left px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                            title="Bấm để nghe phát âm"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            <span>{pat}</span>
                          </button>
                        ))}
                      </div>

                      {unit.isUnlockedInMvp && (
                        <div
                          className={`grid gap-2 pt-2 ${
                            isG7 ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-2 sm:grid-cols-4'
                          }`}
                        >
                          {skillButtons.map((item) => (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => {
                                playClickSound();
                                setActiveLesson({ unit, skill: item.key });
                              }}
                              className={`btn-3d p-2.5 rounded-2xl border-2 ${item.border} flex flex-col items-center text-center cursor-pointer`}
                            >
                              <span className="text-2xl mb-1">{item.emoji}</span>
                              <span className="font-extrabold text-slate-800 text-xs sm:text-sm">
                                {item.label}
                              </span>
                              <span className="text-[11px] font-black text-emerald-600 mt-0.5">
                                {item.score > 0 ? `${item.score}đ` : 'Mới'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
              </>
            )}
          </div>

          {/* RIGHT SIDEBAR: PET / GUARDIAN + BADGES + LEADERBOARD */}
          <div className="lg:col-span-4 space-y-5">
            {pet && (
              <VirtualPetCard
                pet={pet}
                diamonds={student.diamonds}
                stars={student.stars}
                gradeLevel={gradeLevel}
                onUpdatePet={handleUpdatePet}
              />
            )}

            <div className="bg-white rounded-3xl shadow-md border-2 border-slate-100 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-black text-slate-800 flex items-center gap-1.5">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>Thành Tích & Huy Hiệu</span>
                </h3>
                <span className="text-xs font-extrabold text-indigo-600">
                  {earnedBadges.size} / {BADGE_CATALOG.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {BADGE_CATALOG.map((b) => {
                  const unlocked = earnedBadges.has(b.code);
                  return (
                    <div
                      key={b.code}
                      title={b.description}
                      className={`p-3 rounded-2xl border-2 flex items-center gap-2.5 ${
                        unlocked
                          ? 'border-amber-200 bg-amber-50/50'
                          : 'border-slate-100 bg-slate-50 opacity-45 grayscale'
                      }`}
                    >
                      <span className="text-2xl">{b.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 leading-tight truncate">
                          {b.title}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 line-clamp-2">
                          {b.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-md border-2 border-slate-100 p-5">
              <h3 className="text-lg font-black text-slate-800 flex items-center gap-1.5 mb-3">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span>Bảng Xếp Hạng Lớp {student.class_code}</span>
              </h3>

              <div className="space-y-2">
                {leaderboard.map((entry) => {
                  const isMe = entry.student_code === student.student_code;
                  const petVis = getPetVisual(entry.pet.pet_type, entry.pet.level);
                  return (
                    <div
                      key={entry.student_code}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between ${
                        isMe
                          ? 'bg-indigo-50 border-indigo-300'
                          : 'bg-slate-50/60 border-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-black text-sm text-amber-600">
                          {entry.rank === 1
                            ? '🥇'
                            : entry.rank === 2
                            ? '🥈'
                            : entry.rank === 3
                            ? '🥉'
                            : `#${entry.rank}`}
                        </span>
                        <span className="text-2xl">{entry.avatar_emoji}</span>
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-800 text-xs sm:text-sm truncate">
                            {entry.full_name} {isMe && '(Bạn)'}
                          </div>
                          <div className="text-[11px] font-bold text-slate-500">
                            {petVis.emoji} {entry.pet.pet_name} (Lv.{entry.pet.level})
                          </div>
                        </div>
                      </div>

                      <div className="font-black text-amber-700 text-sm shrink-0">
                        ⭐ {entry.stars}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
