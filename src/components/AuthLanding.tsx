import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  GraduationCap,
  Users,
  Sparkles,
  KeyRound,
  ArrowLeft,
  LogIn,
  UserPlus,
  Search,
} from 'lucide-react';
import {
  supabase,
  invokeSchoolPortal,
  buildStudentAuthEmail,
  buildStudentAuthPassword,
} from '../lib/supabase';
import { GradeLevel } from '../types';
import { playClickSound, playCorrectSound, playEncourageSound } from '../services/soundEffects';

interface RosterStudent {
  student_code: string;
  full_name: string;
  avatar_emoji: string;
}

interface RosterResponse {
  class_code: string;
  class_name: string;
  school_year: string;
  grade_level: GradeLevel;
  students: RosterStudent[];
}

interface AuthLandingProps {
  onOpenParentReport: (studentCode: string) => void;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({ onOpenParentReport }) => {
  const [activeRole, setActiveRole] = useState<'student' | 'parent' | 'teacher'>('student');

  // Student login state
  const [classCodeInput, setClassCodeInput] = useState('4A1');
  const [roster, setRoster] = useState<RosterResponse | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<RosterStudent | null>(null);
  const [pin, setPin] = useState('');
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentError, setStudentError] = useState('');

  // Parent lookup state
  const [parentCode, setParentCode] = useState('4A1-01');

  // Teacher auth state
  const [teacherMode, setTeacherMode] = useState<'login' | 'register'>('login');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [schoolName, setSchoolName] = useState('Trường Tiểu học & THCS Nam Trực');
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [teacherError, setTeacherError] = useState('');
  const [teacherSuccess, setTeacherSuccess] = useState('');

  const loadClassRoster = async (codeToFetch: string) => {
    const clean = codeToFetch.trim().toUpperCase();
    if (!clean) {
      setStudentError('Hãy nhập Mã lớp nhé (ví dụ: 4A1 hoặc 7A1)!');
      return;
    }
    setStudentLoading(true);
    setStudentError('');
    try {
      const data = await invokeSchoolPortal<RosterResponse>({
        action: 'list_class_roster',
        class_code: clean,
      });
      setRoster(data);
      setSelectedStudent(null);
      setPin('');
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Không tìm thấy lớp học.');
      setRoster(null);
    } finally {
      setStudentLoading(false);
    }
  };

  useEffect(() => {
    loadClassRoster('4A1');
  }, []);

  const handlePinDigit = async (digit: string) => {
    playClickSound();
    if (pin.length >= 4 || studentLoading || !selectedStudent || !roster) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setStudentError('');

    if (nextPin.length === 4) {
      setStudentLoading(true);
      try {
        const email = buildStudentAuthEmail(selectedStudent.student_code);
        const password = buildStudentAuthPassword(roster.class_code, nextPin);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          playEncourageSound();
          setStudentError('Mã PIN chưa đúng rồi! Hãy bấm lại 4 chữ số nhé! 💡');
          setPin('');
        } else {
          playCorrectSound(false);
        }
      } catch {
        setStudentError('Không thể đăng nhập. Hãy thử lại nhé!');
        setPin('');
      } finally {
        setStudentLoading(false);
      }
    }
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError('');
    setTeacherSuccess('');
    setTeacherLoading(true);

    try {
      if (teacherMode === 'register') {
        await invokeSchoolPortal({
          action: 'register_teacher',
          email: teacherEmail,
          password: teacherPassword,
          full_name: teacherName,
          school_name: schoolName,
        });
        setTeacherSuccess('Tạo tài khoản thành công! Đang đăng nhập...');
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: teacherEmail.trim().toLowerCase(),
        password: teacherPassword,
      });

      if (error) {
        throw new Error('Email hoặc mật khẩu chưa chính xác.');
      }
    } catch (err) {
      setTeacherError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setTeacherLoading(false);
    }
  };

  const fillDemoTeacher = () => {
    playClickSound();
    setTeacherMode('login');
    setTeacherEmail('giaovien@globalsuccess4.edu.vn');
    setTeacherPassword('GiaoVien123!');
    setTeacherError('');
  };

  const isG7 = roster?.grade_level === 7;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-100 via-indigo-50/50 to-amber-50 py-6 px-4 flex flex-col items-center">
      {/* Header Banner */}
      <div className="max-w-4xl w-full text-center mb-6">
        <div className="inline-flex items-center gap-2 bg-white/95 px-4 py-1.5 rounded-full shadow-xs border border-sky-200 text-indigo-700 font-extrabold text-xs sm:text-sm mb-3">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>SGK Tiếng Anh Global Success — Khối 4 (20 Unit) & Khối 7 (12 Unit)</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight flex items-center justify-center gap-3">
          <span>🐉</span>
          <span>English Buddy 4 & 7</span>
          <span>🦉</span>
        </h1>
        <p className="text-slate-600 font-semibold mt-1 text-base sm:text-lg">
          Tự học chuẩn SGK — Trò chơi tương tác & Leo hạng — Sổ liên lạc Giáo viên & Phụ huynh
        </p>
      </div>

      {/* 3-Role Switcher Tabs */}
      <div className="max-w-2xl w-full grid grid-cols-3 gap-2 sm:gap-3 bg-white/85 p-2 rounded-3xl shadow-md border-2 border-sky-100 mb-6">
        <button
          type="button"
          onClick={() => {
            playClickSound();
            setActiveRole('student');
          }}
          className={`btn-3d py-3 px-2 rounded-2xl font-extrabold text-sm sm:text-base flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeRole === 'student'
              ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-sky-50'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Học sinh</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playClickSound();
            setActiveRole('parent');
          }}
          className={`btn-3d py-3 px-2 rounded-2xl font-extrabold text-sm sm:text-base flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeRole === 'parent'
              ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-emerald-50'
          }`}
        >
          <Users className="w-5 h-5" />
          <span>Phụ huynh</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playClickSound();
            setActiveRole('teacher');
          }}
          className={`btn-3d py-3 px-2 rounded-2xl font-extrabold text-sm sm:text-base flex flex-col sm:flex-row items-center justify-center gap-1.5 transition-all cursor-pointer ${
            activeRole === 'teacher'
              ? 'bg-gradient-to-r from-violet-500 to-purple-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-violet-50'
          }`}
        >
          <GraduationCap className="w-5 h-5" />
          <span>Giáo viên</span>
        </button>
      </div>

      {/* ==================== TAB 1: STUDENT LOGIN ==================== */}
      {activeRole === 'student' && (
        <div
          className={`max-w-2xl w-full bg-white rounded-3xl shadow-xl border-4 p-5 sm:p-8 animate-pop ${
            isG7 ? 'border-indigo-300' : 'border-sky-200'
          }`}
        >
          {!selectedStudent ? (
            <div>
              {/* Quick Demo Switcher between Grade 4 and Grade 7 */}
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-500">Chọn nhanh lớp mẫu:</span>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setClassCodeInput('4A1');
                    loadClassRoster('4A1');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                    classCodeInput === '4A1'
                      ? 'bg-sky-500 text-white border-sky-600 shadow-xs'
                      : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  🎒 Lớp 4A1 (Tiểu học • 20 Unit)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setClassCodeInput('7A1');
                    loadClassRoster('7A1');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition-all cursor-pointer ${
                    classCodeInput === '7A1'
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                      : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                  }`}
                >
                  🎓 Lớp 7A1 (THCS • 12 Unit • 6 kỹ năng)
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-3 mb-6">
                <div className="flex-1">
                  <label className="block text-sm font-extrabold text-slate-800 mb-1.5">
                    1️⃣ Nhập Mã lớp (VD: 4A1 hoặc 7A1):
                  </label>
                  <input
                    type="text"
                    value={classCodeInput}
                    onChange={(e) => setClassCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && loadClassRoster(classCodeInput)}
                    placeholder="Ví dụ: 4A1 hoặc 7A1"
                    className="w-full text-xl font-black uppercase tracking-wider px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:outline-none bg-slate-50/70"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadClassRoster(classCodeInput)}
                  disabled={studentLoading}
                  className={`btn-3d text-white font-extrabold px-6 py-3.5 rounded-2xl shadow-md cursor-pointer ${
                    isG7 ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-sky-500 hover:bg-sky-600'
                  }`}
                >
                  {studentLoading ? 'Đang tìm...' : 'Tìm lớp 🔍'}
                </button>
              </div>

              {studentError && (
                <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-bold text-center">
                  {studentError}
                </div>
              )}

              {roster && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-800 flex items-center gap-2">
                      <span>2️⃣ Chọn tên trong</span>
                      <span className={isG7 ? 'text-indigo-600' : 'text-sky-600'}>
                        {roster.class_name}
                      </span>
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                          isG7
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {isG7 ? '🎓 Khối 7 THCS' : '🎒 Khối 4 Tiểu học'}
                      </span>
                      <span className="text-xs font-bold bg-amber-100 text-amber-800 px-3 py-1 rounded-full">
                        PIN mẫu: 1234
                      </span>
                    </div>
                  </div>

                  {roster.students.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl text-slate-500 font-semibold">
                      Lớp này chưa có học sinh nào. Thầy/Cô hãy thêm học sinh ở mục Giáo viên nhé!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {roster.students.map((st) => (
                        <button
                          key={st.student_code}
                          type="button"
                          onClick={() => {
                            playClickSound();
                            setSelectedStudent(st);
                            setPin('');
                            setStudentError('');
                          }}
                          className={`btn-3d group p-4 rounded-2xl border-2 bg-gradient-to-b from-white hover:shadow-md flex sm:flex-col items-center gap-3 text-left sm:text-center transition-all cursor-pointer ${
                            isG7
                              ? 'border-indigo-100 hover:border-indigo-500 to-indigo-50/60'
                              : 'border-sky-100 hover:border-sky-400 to-sky-50/70'
                          }`}
                        >
                          <span className="text-4xl sm:text-5xl group-hover:scale-110 transition-transform">
                            {st.avatar_emoji}
                          </span>
                          <div>
                            <div className="font-extrabold text-slate-800 text-base leading-snug">
                              {st.full_name}
                            </div>
                            <div
                              className={`text-xs font-bold mt-0.5 ${
                                isG7 ? 'text-indigo-600' : 'text-sky-600'
                              }`}
                            >
                              Mã HS: {st.student_code}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* 4-DIGIT PIN PAD */
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  playClickSound();
                  setSelectedStudent(null);
                  setPin('');
                  setStudentError('');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-indigo-600 mb-3 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Chọn bạn khác
              </button>

              <div className="flex flex-col items-center mb-4">
                <div className="text-6xl mb-2 animate-float">{selectedStudent.avatar_emoji}</div>
                <h2 className="text-2xl font-extrabold text-slate-800">
                  Xin chào, {selectedStudent.full_name}! 👋
                </h2>
                <p className="text-slate-600 font-semibold text-sm mt-0.5">
                  Nhập <span className="text-indigo-600 font-extrabold">Mã PIN 4 số</span> để vào{' '}
                  {isG7 ? 'Đấu trường Tiếng Anh 7' : 'Góc học tập Tiếng Anh 4'} (Mẫu:{' '}
                  <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-lg font-extrabold">
                    1234
                  </span>
                  )
                </p>
              </div>

              <div className="flex justify-center gap-3 my-5">
                {[0, 1, 2, 3].map((idx) => {
                  const filled = idx < pin.length;
                  return (
                    <div
                      key={idx}
                      className={`w-14 h-14 rounded-2xl border-3 flex items-center justify-center text-2xl font-black transition-all ${
                        filled
                          ? isG7
                            ? 'bg-indigo-600 border-indigo-700 text-white scale-105 shadow-md'
                            : 'bg-sky-500 border-sky-600 text-white scale-105 shadow-md'
                          : 'bg-slate-50 border-slate-200 text-slate-300'
                      }`}
                    >
                      {filled ? '★' : '•'}
                    </div>
                  );
                })}
              </div>

              {studentError && (
                <div className="mb-4 p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-bold text-sm">
                  {studentError}
                </div>
              )}

              <div className="max-w-xs mx-auto grid grid-cols-3 gap-3">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                  <button
                    key={num}
                    type="button"
                    disabled={studentLoading}
                    onClick={() => handlePinDigit(num)}
                    className={`btn-3d h-16 rounded-2xl border-2 text-2xl font-black shadow-xs cursor-pointer ${
                      isG7
                        ? 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-950'
                        : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900'
                    }`}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setPin('');
                  }}
                  className="btn-3d h-16 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-sm font-extrabold text-rose-700 cursor-pointer"
                >
                  Xóa hết
                </button>
                <button
                  type="button"
                  disabled={studentLoading}
                  onClick={() => handlePinDigit('0')}
                  className={`btn-3d h-16 rounded-2xl border-2 text-2xl font-black shadow-xs cursor-pointer ${
                    isG7
                      ? 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-950'
                      : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900'
                  }`}
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    setPin((p) => p.slice(0, -1));
                  }}
                  className="btn-3d h-16 rounded-2xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 text-lg font-extrabold text-amber-800 cursor-pointer"
                >
                  ⌫ Lùi
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: PARENT PORTAL LOOKUP ==================== */}
      {activeRole === 'parent' && (
        <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border-4 border-emerald-200 p-6 sm:p-8 animate-pop">
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3 text-3xl">
              👨‍👩‍👧
            </div>
            <h2 className="text-2xl font-extrabold text-slate-800">
              Cổng Phụ Huynh Tra Cứu Kết Quả (Khối 4 & Khối 7)
            </h2>
            <p className="text-slate-600 text-sm font-semibold mt-1">
              Nhập <span className="text-emerald-700 font-bold">Mã học sinh</span> để xem chi tiết điểm các kỹ năng, thời gian tự học và nhận xét của giáo viên.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (parentCode.trim()) {
                playClickSound();
                onOpenParentReport(parentCode.trim().toUpperCase());
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-extrabold text-slate-700 mb-1.5">
                Mã học sinh:
              </label>
              <input
                type="text"
                value={parentCode}
                onChange={(e) => setParentCode(e.target.value.toUpperCase())}
                placeholder="Ví dụ: 4A1-01 hoặc 7A1-01"
                className="w-full text-xl font-black uppercase px-4 py-3.5 rounded-2xl border-2 border-emerald-200 focus:border-emerald-500 focus:outline-none bg-emerald-50/40"
              />
            </div>

            <div className="space-y-2 text-xs font-bold text-slate-500">
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Mẫu Khối 4:</span>
                {['4A1-01', '4A1-02', '4A1-03'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setParentCode(sample);
                      onOpenParentReport(sample);
                    }}
                    className="px-3 py-1 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Mẫu Khối 7:</span>
                {['7A1-01', '7A1-02', '7A1-03'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setParentCode(sample);
                      onOpenParentReport(sample);
                    }}
                    className="px-3 py-1 rounded-full bg-indigo-100 hover:bg-indigo-200 text-indigo-800 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn-3d w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-lg shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Search className="w-5 h-5" />
              <span>Xem sổ liên lạc học tập</span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== TAB 3: TEACHER LOGIN / REGISTER ==================== */}
      {activeRole === 'teacher' && (
        <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border-4 border-violet-200 p-6 sm:p-8 animate-pop">
          <div className="mb-5">
            <h2 className="text-2xl font-extrabold text-slate-800">
              👩‍🏫 Cổng Giáo Viên Quản Lý Lớp (Khối 4 & Khối 7)
            </h2>
            <p className="text-slate-500 text-sm font-semibold">
              Quản lý chung cả các lớp Tiểu học (Lớp 4) và THCS (Lớp 7) trên cùng một tài khoản
            </p>
          </div>

          <div className="mb-5 p-3.5 rounded-2xl bg-violet-50 border border-violet-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="text-xs text-violet-900 font-semibold">
              <span className="font-extrabold">TK Giáo viên mẫu (có sẵn cả lớp 4A1 & lớp 7A1):</span>
              <br />
              giaovien@globalsuccess4.edu.vn • MK: <code className="font-bold">GiaoVien123!</code>
            </div>
            <button
              type="button"
              onClick={fillDemoTeacher}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Điền nhanh TK mẫu
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl mb-5">
            <button
              type="button"
              onClick={() => {
                setTeacherMode('login');
                setTeacherError('');
              }}
              className={`py-2 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                teacherMode === 'login' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <LogIn className="w-4 h-4" /> Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setTeacherMode('register');
                setTeacherError('');
              }}
              className={`py-2 rounded-xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                teacherMode === 'register' ? 'bg-white text-violet-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              <UserPlus className="w-4 h-4" /> Đăng ký GV mới
            </button>
          </div>

          <form onSubmit={handleTeacherSubmit} className="space-y-4">
            {teacherMode === 'register' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Họ và tên Giáo viên:
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Ví dụ: Cô Trần Thị Mai"
                    className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-violet-500 focus:outline-none font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">
                    Tên trường:
                  </label>
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="Trường Tiểu học / THCS..."
                    className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-violet-500 focus:outline-none font-semibold"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Email:</label>
              <input
                type="email"
                required
                value={teacherEmail}
                onChange={(e) => setTeacherEmail(e.target.value)}
                placeholder="giaovien@truong.edu.vn"
                className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-violet-500 focus:outline-none font-semibold"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Mật khẩu:</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-violet-500 focus:outline-none font-semibold"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute right-4 top-4" />
              </div>
            </div>

            {teacherError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">
                {teacherError}
              </div>
            )}
            {teacherSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold">
                {teacherSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={teacherLoading}
              className="btn-3d w-full py-3.5 rounded-2xl bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white font-extrabold text-lg shadow-lg cursor-pointer"
            >
              {teacherLoading
                ? 'Đang xử lý...'
                : teacherMode === 'login'
                ? 'Đăng nhập Bảng quản lý'
                : 'Tạo tài khoản & Vào quản lý'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
