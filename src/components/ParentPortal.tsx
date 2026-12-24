import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Clock,
  Star,
  Flame,
  MessageSquareHeart,
  Award,
  Search,
  BookOpenCheck,
} from 'lucide-react';
import { invokeSchoolPortal } from '../lib/supabase';
import { getCurriculumByGrade } from '../data/curriculum';
import { BADGE_CATALOG } from '../data/badges';
import {
  ExamResultRecord,
  GradeLevel,
  SkillAttemptRecord,
  UnitProgressRecord,
  VirtualPetRecord,
} from '../types';
import { getPetVisual, getTeenRankTier } from './VirtualPetCard';

interface ParentPortalProps {
  initialStudentCode: string;
  onBack: () => void;
}

interface ParentReportResponse {
  student: {
    id: number;
    student_code: string;
    full_name: string;
    avatar_emoji: string;
    class_code: string;
    class_name: string;
    grade_level?: GradeLevel;
    stars: number;
    diamonds: number;
    streak_days: number;
    last_active_date: string | null;
    total_study_seconds: number;
    teacher_note: string;
  };
  pet: VirtualPetRecord | null;
  progress: UnitProgressRecord[];
  recent_attempts: SkillAttemptRecord[];
  badges: { badge_code: string; earned_at: string }[];
  exam_results?: ExamResultRecord[];
}

const SKILL_NAME_VI: Record<string, string> = {
  vocabulary: 'Từ vựng',
  grammar: 'Ngữ pháp',
  listening: 'Nghe hiểu',
  reading: 'Đọc hiểu',
  sentence: 'Viết câu',
  speaking: 'Luyện nói',
};

export const ParentPortal: React.FC<ParentPortalProps> = ({ initialStudentCode, onBack }) => {
  const [codeInput, setCodeInput] = useState(initialStudentCode);
  const [report, setReport] = useState<ParentReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async (code: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await invokeSchoolPortal<ParentReportResponse>({
        action: 'parent_lookup',
        student_code: code.trim().toUpperCase(),
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tìm thấy dữ liệu học sinh.');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport(initialStudentCode);
  }, [initialStudentCode, fetchReport]);

  const formatMinutes = (secs: number) => {
    if (secs < 60) return `${secs} giây`;
    return `${Math.round(secs / 60)} phút`;
  };

  const gradeLevel: GradeLevel = report?.student.grade_level === 7 ? 7 : 4;
  const isG7 = gradeLevel === 7;
  const unitsCatalog = getCurriculumByGrade(gradeLevel);
  const totalUnitsCount = unitsCatalog.length;
  const maxUnitStars = isG7 ? 18 : 12;

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-sky-50 py-6 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 font-extrabold text-slate-700 hover:border-emerald-400 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại trang chủ
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (codeInput.trim()) fetchReport(codeInput);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Mã HS (4A1-01 / 7A1-01)"
              className="px-3.5 py-2 rounded-xl border-2 border-emerald-200 font-extrabold uppercase text-sm bg-white w-48"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center gap-1 cursor-pointer"
            >
              <Search className="w-4 h-4" /> Tra cứu
            </button>
          </form>
        </div>

        {loading ? (
          <div className="p-12 bg-white rounded-3xl shadow-xs text-center font-bold text-emerald-700">
            Đang tải sổ liên lạc học tập của con...
          </div>
        ) : error ? (
          <div className="p-8 bg-white rounded-3xl border-2 border-rose-200 text-center">
            <p className="text-rose-700 font-extrabold mb-2">{error}</p>
            <p className="text-sm text-slate-500">
              Phụ huynh vui lòng kiểm tra lại Mã học sinh (ví dụ: <b>4A1-01</b> cho Lớp 4 hoặc <b>7A1-01</b> cho Lớp 7).
            </p>
          </div>
        ) : (
          report && (
            <>
              {/* Student Profile Card */}
              <div className="bg-white rounded-3xl shadow-md border-2 border-emerald-200 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="text-6xl">{report.student.avatar_emoji}</div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="inline-block px-3 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                        Sổ Liên Lạc Tiếng Anh Lớp {gradeLevel}
                      </span>
                      {isG7 && (
                        <span className="inline-block px-3 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                          {getTeenRankTier(report.student.stars).icon}{' '}
                          {getTeenRankTier(report.student.stars).title}
                        </span>
                      )}
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-800">
                      {report.student.full_name}
                    </h1>
                    <p className="text-sm font-bold text-slate-500">
                      {report.student.class_name} • Mã HS:{' '}
                      <span className="text-emerald-700">{report.student.student_code}</span>
                    </p>
                  </div>
                </div>

                {report.pet && (
                  <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
                    <span className="text-4xl">
                      {getPetVisual(report.pet.pet_type, report.pet.level).emoji}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-amber-800">
                        {isG7 ? 'Linh vật đồng hành' : 'Thú cưng của con'}
                      </div>
                      <div className="font-black text-slate-800">
                        {report.pet.pet_name} (Cấp {report.pet.level})
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <Star className="w-4 h-4 text-amber-500" /> Tổng Sao tích lũy
                  </div>
                  <div className="text-2xl font-black text-amber-600 mt-1">
                    {report.student.stars} ⭐
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <Clock className="w-4 h-4 text-sky-500" /> Thời gian tự học
                  </div>
                  <div className="text-2xl font-black text-sky-700 mt-1">
                    {formatMinutes(report.student.total_study_seconds)}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <Flame className="w-4 h-4 text-orange-500" /> Chuỗi ngày chăm học
                  </div>
                  <div className="text-2xl font-black text-orange-600 mt-1">
                    {report.student.streak_days} ngày
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <BookOpenCheck className="w-4 h-4 text-emerald-500" /> Số Unit đã học
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {report.progress.length} / {totalUnitsCount}
                  </div>
                </div>
              </div>

              {/* Teacher's Note */}
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-3xl border-2 border-emerald-200 p-5">
                <h2 className="text-base font-black text-emerald-900 flex items-center gap-2 mb-1.5">
                  <MessageSquareHeart className="w-5 h-5 text-emerald-600" />
                  <span>Nhận xét của Giáo viên</span>
                </h2>
                <p className="text-slate-700 font-semibold text-sm sm:text-base">
                  {report.student.teacher_note
                    ? `“${report.student.teacher_note}”`
                    : 'Con đang duy trì lộ trình tự học tốt. Bố mẹ hãy khích lệ con hoàn thành đều đặn các kỹ năng mỗi ngày nhé!'}
                </p>
              </div>

              {/* Timed Midterm & Final Exam Scores (Scale of 10) */}
              <div className="bg-white rounded-3xl shadow-2xs border-2 border-amber-200 p-6">
                <h2 className="text-lg font-black text-slate-800 mb-3">
                  ⏱️ Bảng điểm Đề kiểm tra Giữa kỳ & Học kỳ (Thang điểm 10)
                </h2>
                {!report.exam_results || report.exam_results.length === 0 ? (
                  <p className="text-sm text-slate-500 font-semibold">
                    Con chưa thực hiện bài kiểm tra định kỳ bấm giờ nào.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {report.exam_results.map((er, i) => (
                      <div
                        key={er.id || i}
                        className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-extrabold text-slate-800 text-sm">
                            {er.exam_title}
                          </div>
                          <div className="text-xs font-semibold text-slate-500 mt-0.5">
                            Đúng {er.correct_count}/{er.total_questions} câu • Làm trong{' '}
                            {formatMinutes(er.duration_seconds)} •{' '}
                            {new Date(er.created_at).toLocaleDateString('vi-VN')}
                          </div>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 font-black text-base text-indigo-700 shrink-0">
                          {er.score_10}/10đ
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Unit-by-unit Score Breakdown (4 skills for Grade 4; 6 skills for Grade 7) */}
              <div className="bg-white rounded-3xl shadow-2xs border border-slate-200 p-6">
                <h2 className="text-lg font-black text-slate-800 mb-4">
                  📊 Kết quả {isG7 ? '6 kỹ năng' : '4 kỹ năng'} theo từng Unit (Global Success {gradeLevel})
                </h2>

                {report.progress.length === 0 ? (
                  <p className="text-sm text-slate-500 font-semibold">
                    Con chưa hoàn thành bài luyện tập nào.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {report.progress.map((up) => {
                      const unitInfo = unitsCatalog.find((u) => u.unitNumber === up.unit_number);
                      const skillBars = isG7
                        ? [
                            { label: 'Từ vựng', val: up.vocab_score || 0, bar: 'bg-sky-500' },
                            { label: 'Ngữ pháp', val: up.grammar_score || 0, bar: 'bg-indigo-600' },
                            { label: 'Nghe hiểu', val: up.listening_score || 0, bar: 'bg-violet-500' },
                            { label: 'Đọc hiểu', val: up.reading_score || 0, bar: 'bg-teal-600' },
                            { label: 'Viết câu', val: up.sentence_score || 0, bar: 'bg-amber-500' },
                            { label: 'Luyện nói', val: up.speaking_score || 0, bar: 'bg-rose-500' },
                          ]
                        : [
                            { label: 'Từ vựng', val: up.vocab_score || 0, bar: 'bg-sky-500' },
                            { label: 'Nghe hiểu', val: up.listening_score || 0, bar: 'bg-violet-500' },
                            { label: 'Mẫu câu', val: up.sentence_score || 0, bar: 'bg-amber-500' },
                            { label: 'Luyện nói', val: up.speaking_score || 0, bar: 'bg-rose-500' },
                          ];

                      return (
                        <div
                          key={up.unit_number}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <div>
                              <span className="font-black text-slate-800 text-base">
                                Unit {up.unit_number}: {unitInfo?.titleEn || ''}
                              </span>
                              <span className="text-xs font-bold text-slate-500 ml-2">
                                ({unitInfo?.titleVi})
                              </span>
                            </div>
                            <span className="text-sm font-black text-amber-600">
                              ⭐ {up.stars_earned} / {maxUnitStars} sao
                            </span>
                          </div>

                          <div
                            className={`grid gap-2.5 ${
                              isG7 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
                            }`}
                          >
                            {skillBars.map((sk) => (
                              <div
                                key={sk.label}
                                className="bg-white p-2.5 rounded-xl border border-slate-100"
                              >
                                <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                                  <span>{sk.label}</span>
                                  <span className="font-black text-slate-800">{sk.val}/100</span>
                                </div>
                                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full ${sk.bar}`}
                                    style={{ width: `${sk.val}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Badges & Recent Activity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white rounded-3xl shadow-2xs border border-slate-200 p-5">
                  <h3 className="font-black text-slate-800 flex items-center gap-1.5 mb-3">
                    <Award className="w-5 h-5 text-amber-500" /> Huy hiệu con đạt được
                  </h3>
                  {report.badges.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa mở khóa huy hiệu nào.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {report.badges.map((b) => {
                        const def = BADGE_CATALOG.find((x) => x.code === b.badge_code);
                        if (!def) return null;
                        return (
                          <div
                            key={b.badge_code}
                            className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2"
                          >
                            <span className="text-2xl">{def.emoji}</span>
                            <div>
                              <div className="text-xs font-extrabold text-slate-800">{def.title}</div>
                              <div className="text-[10px] font-semibold text-slate-500">
                                {def.description}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-3xl shadow-2xs border border-slate-200 p-5">
                  <h3 className="font-black text-slate-800 mb-3">🕒 Lịch sử luyện tập gần đây</h3>
                  {report.recent_attempts.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa có lượt luyện tập mới.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {report.recent_attempts.map((att, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-extrabold text-slate-800">
                              Unit {att.unit_number} • {SKILL_NAME_VI[att.skill_type] || att.skill_type}
                            </span>
                            <div className="text-slate-400">
                              {new Date(att.created_at).toLocaleString('vi-VN')}
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black">
                            {att.score} điểm
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
};
