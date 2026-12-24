import React, { useState, useEffect, useCallback } from 'react';
import {
  LogOut,
  Plus,
  UserPlus,
  KeyRound,
  Trash2,
  Save,
  Sparkles,
  Users,
  BarChart3,
  Cpu,
} from 'lucide-react';
import { supabase, invokeSchoolPortal } from '../lib/supabase';
import {
  ClassRecord,
  ExamResultRecord,
  GradeLevel,
  PetType,
  StudentRecord,
  UnitProgressRecord,
} from '../types';
import { getCurriculumByGrade } from '../data/curriculum';
import { getExamsByGrade } from '../data/exams';

interface TeacherPortalProps {
  userId: string;
  userEmail: string;
  accessToken: string;
  onSignOut: () => void;
}

const AVATAR_CHOICES_G4 = ['🦊', '🐼', '🐱', '🐶', '🐰', '🦁', '🐯', '🐸', '🐨', '🦄'];
const AVATAR_CHOICES_G7 = ['🦉', '🐺', '🔥', '⚡', '🦅', '🚀', '🎸', '🏆', '🌟', '🐉'];

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  userId,
  userEmail,
  accessToken,
  onSignOut,
}) => {
  const [teacherName, setTeacherName] = useState('Giáo viên');
  const [schoolName, setSchoolName] = useState('Trường Tiểu học & THCS');
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [progressByStudent, setProgressByStudent] = useState<Record<number, UnitProgressRecord[]>>(
    {}
  );
  const [examsByStudent, setExamsByStudent] = useState<Record<number, ExamResultRecord[]>>({});
  const [loading, setLoading] = useState(true);

  // Create class state
  const [showNewClass, setShowNewClass] = useState(false);
  const [newClassGrade, setNewClassGrade] = useState<GradeLevel>(4);
  const [newClassCode, setNewClassCode] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Create student state
  const [showNewStudent, setShowNewStudent] = useState(false);
  const [stName, setStName] = useState('');
  const [stPin, setStPin] = useState('1234');
  const [stAvatar, setStAvatar] = useState('🦊');
  const [stPet, setStPet] = useState<PetType>('dragon');

  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  const loadTeacherDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: profile }, { data: classRows }] = await Promise.all([
        supabase.from('teacher_profiles').select('*').eq('user_id', userId).maybeSingle(),
        supabase
          .from('classes')
          .select('*')
          .eq('teacher_user_id', userId)
          .order('grade_level', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);

      if (profile) {
        setTeacherName(profile.full_name);
        setSchoolName(profile.school_name);
      }

      const clsList = (classRows || []) as ClassRecord[];
      setClasses(clsList);
      if (clsList.length > 0) {
        setSelectedClassId((prev) =>
          prev && clsList.some((c) => c.id === prev) ? prev : clsList[0].id
        );
      } else {
        setSelectedClassId(null);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadClassStudents = useCallback(async (classId: number) => {
    const [{ data: stRows }, { data: progRows }, { data: examRows }] = await Promise.all([
      supabase
        .from('students')
        .select('*')
        .eq('class_id', classId)
        .order('student_code', { ascending: true }),
      supabase.from('unit_progress').select('*'),
      supabase.from('exam_results').select('*').order('created_at', { ascending: false }),
    ]);

    const list = (stRows || []) as StudentRecord[];
    setStudents(list);

    const drafts: Record<number, string> = {};
    for (const s of list) drafts[s.id] = s.teacher_note || '';
    setNoteDrafts(drafts);

    const pMap: Record<number, UnitProgressRecord[]> = {};
    for (const p of (progRows || []) as UnitProgressRecord[]) {
      if (!pMap[p.student_id]) pMap[p.student_id] = [];
      pMap[p.student_id].push(p);
    }
    setProgressByStudent(pMap);

    const eMap: Record<number, ExamResultRecord[]> = {};
    for (const er of (examRows || []) as ExamResultRecord[]) {
      if (!eMap[er.student_id]) eMap[er.student_id] = [];
      eMap[er.student_id].push(er);
    }
    setExamsByStudent(eMap);
  }, []);

  useEffect(() => {
    loadTeacherDashboard();
  }, [loadTeacherDashboard]);

  const activeClass = classes.find((c) => c.id === selectedClassId) || null;
  const activeGrade: GradeLevel = activeClass?.grade_level === 7 ? 7 : 4;
  const isActiveG7 = activeGrade === 7;

  useEffect(() => {
    if (selectedClassId) {
      loadClassStudents(selectedClassId);
      setStAvatar(isActiveG7 ? '🦉' : '🦊');
      setStPet(isActiveG7 ? 'owl' : 'dragon');
    } else {
      setStudents([]);
    }
  }, [selectedClassId, isActiveG7, loadClassStudents]);

  const flashMessage = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 4500);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newClassCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 2) {
      flashMessage('Mã lớp cần từ 2–12 ký tự chữ/số không dấu (ví dụ: 4A2 hoặc 7A2).');
      return;
    }
    setBusyAction(true);
    try {
      const { data, error } = await supabase
        .from('classes')
        .insert({
          teacher_user_id: userId,
          class_code: cleanCode,
          class_name:
            newClassName.trim() ||
            `Lớp ${cleanCode} - Global Success ${newClassGrade === 7 ? 'THCS' : 'Tiểu học'}`,
          grade_level: newClassGrade,
          school_year: '2026-2027',
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);
      const created = data as ClassRecord;
      setClasses((prev) => [...prev, created]);
      setSelectedClassId(created.id);
      setNewClassCode('');
      setNewClassName('');
      setShowNewClass(false);
      flashMessage(`✅ Đã tạo lớp ${created.class_code} (Khối ${newClassGrade}) thành công!`);
    } catch (err) {
      flashMessage(
        `❌ ${err instanceof Error ? err.message : 'Lỗi tạo lớp (có thể mã lớp đã tồn tại).'}`
      );
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId) return;
    if (!/^[0-9]{4}$/.test(stPin)) {
      flashMessage('Mã PIN của học sinh phải gồm đúng 4 chữ số!');
      return;
    }
    setBusyAction(true);
    try {
      const petNames: Record<PetType, string> = {
        dragon: 'Rồng Nhỏ',
        cat: 'Mèo Mây',
        panda: 'Gấu Bư',
        fox: 'Cáo Sao',
        owl: 'Cú Học Bá',
        wolf: 'Sói Băng',
        phoenix: 'Phượng Hoàng Lửa',
      };

      const res = await invokeSchoolPortal<{ ok: boolean; student: StudentRecord }>(
        {
          action: 'create_student',
          class_id: selectedClassId,
          full_name: stName,
          pin: stPin,
          avatar_emoji: stAvatar,
          pet_type: stPet,
          pet_name: petNames[stPet] || 'Linh Vật',
        },
        accessToken
      );

      setStName('');
      setStPin('1234');
      setShowNewStudent(false);
      await loadClassStudents(selectedClassId);
      flashMessage(
        `✅ Đã thêm HS ${res.student.full_name} — Mã HS: ${res.student.student_code} (PIN: ${res.student.pin_display})`
      );
    } catch (err) {
      flashMessage(`❌ ${err instanceof Error ? err.message : 'Lỗi thêm học sinh'}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetPin = async (st: StudentRecord) => {
    const newPin = window.prompt(
      `Nhập Mã PIN 4 số mới cho em ${st.full_name} (${st.student_code}):`,
      st.pin_display || '1234'
    );
    if (!newPin) return;
    if (!/^[0-9]{4}$/.test(newPin.trim())) {
      window.alert('Mã PIN phải gồm đúng 4 chữ số (ví dụ: 1234).');
      return;
    }
    setBusyAction(true);
    try {
      await invokeSchoolPortal(
        { action: 'reset_student_pin', student_id: st.id, pin: newPin.trim() },
        accessToken
      );
      if (selectedClassId) await loadClassStudents(selectedClassId);
      flashMessage(`✅ Đã cập nhật PIN mới (${newPin.trim()}) cho em ${st.full_name}!`);
    } catch (err) {
      flashMessage(`❌ ${err instanceof Error ? err.message : 'Không đổi được PIN'}`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveNote = async (st: StudentRecord) => {
    const note = noteDrafts[st.id] ?? '';
    const { error } = await supabase
      .from('students')
      .update({ teacher_note: note })
      .eq('id', st.id);
    if (!error) {
      flashMessage(`✅ Đã lưu nhận xét gửi phụ huynh em ${st.full_name}!`);
    }
  };

  const handleDeleteStudent = async (st: StudentRecord) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn xóa hồ sơ học sinh ${st.full_name} (${st.student_code})?`
      )
    ) {
      return;
    }
    setBusyAction(true);
    try {
      await invokeSchoolPortal({ action: 'delete_student', student_id: st.id }, accessToken);
      if (selectedClassId) await loadClassStudents(selectedClassId);
      flashMessage(`Đã xóa học sinh ${st.full_name}.`);
    } finally {
      setBusyAction(false);
    }
  };

  const totalStarsClass = students.reduce((acc, s) => acc + s.stars, 0);
  const totalMinutesClass = Math.round(
    students.reduce((acc, s) => acc + s.total_study_seconds, 0) / 60
  );
  const activeUnitsCatalog = getCurriculumByGrade(activeGrade);
  const activeExamsCatalog = getExamsByGrade(activeGrade);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-violet-50 font-extrabold text-violet-800">
        Đang tải Bảng quản lý lớp học (Khối 4 & Khối 7)...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">👩‍🏫</span>
              <h1 className="text-xl font-black text-slate-800">{teacherName}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-xs font-extrabold">
                Quản lý Khối 4 & Khối 7
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500">
              {schoolName} • {userEmail}
            </p>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-xs cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Đăng xuất
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {statusMsg && (
          <div className="p-3.5 rounded-2xl bg-violet-600 text-white font-bold text-sm shadow-md animate-pop">
            {statusMsg}
          </div>
        )}

        {/* Class Selector Bar */}
        <div className="bg-white p-5 rounded-3xl shadow-2xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-extrabold text-slate-600 mr-1">Danh sách lớp:</span>
            {classes.map((cls) => {
              const g = cls.grade_level === 7 ? 7 : 4;
              const selected = cls.id === selectedClassId;
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`px-4 py-2 rounded-2xl font-extrabold text-sm transition-all flex items-center gap-2 cursor-pointer ${
                    selected
                      ? g === 7
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-sky-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>
                    {cls.class_code} — {cls.class_name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      selected
                        ? 'bg-white/20 text-white'
                        : g === 7
                        ? 'bg-indigo-100 text-indigo-800'
                        : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    Khối {g}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowNewClass((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tạo lớp mới (Khối 4 / Khối 7)
          </button>
        </div>

        {/* Create New Class Inline Panel */}
        {showNewClass && (
          <form
            onSubmit={handleCreateClass}
            className="bg-white p-5 rounded-3xl border-2 border-emerald-200 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end animate-pop"
          >
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Chọn chương trình SGK:
              </label>
              <select
                value={newClassGrade}
                onChange={(e) => setNewClassGrade(Number(e.target.value) as GradeLevel)}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 font-extrabold bg-white"
              >
                <option value={4}>🎒 Khối 4 (20 Unit • 4 kỹ năng)</option>
                <option value={7}>🎓 Khối 7 (12 Unit • 6 kỹ năng)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Mã lớp (VD: {newClassGrade === 7 ? '7A2' : '4A2'}):
              </label>
              <input
                type="text"
                required
                value={newClassCode}
                onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
                placeholder={newClassGrade === 7 ? 'Ví dụ: 7A2' : 'Ví dụ: 4A2'}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 font-black uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1">
                Tên hiển thị lớp:
              </label>
              <input
                type="text"
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder={`Lớp ${newClassGrade === 7 ? '7A2' : '4A2'} - Global Success`}
                className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 font-semibold"
              />
            </div>
            <button
              type="submit"
              disabled={busyAction}
              className="py-2.5 px-5 rounded-xl bg-emerald-600 text-white font-extrabold cursor-pointer"
            >
              {busyAction ? 'Đang tạo...' : 'Lưu lớp học'}
            </button>
          </form>
        )}

        {activeClass ? (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-3xl border border-slate-200 flex items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    isActiveG7 ? 'bg-indigo-100 text-indigo-700' : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">
                    Sĩ số lớp {activeClass.class_code} (Khối {activeGrade})
                  </div>
                  <div className="text-2xl font-black text-slate-800">{students.length} học sinh</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-slate-200 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">Tổng Sao cả lớp đạt được</div>
                  <div className="text-2xl font-black text-amber-600">{totalStarsClass} ⭐</div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-slate-200 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-500">Tổng thời gian tự học</div>
                  <div className="text-2xl font-black text-emerald-700">{totalMinutesClass} phút</div>
                </div>
              </div>
            </div>

            {/* Student Management Table */}
            <div className="bg-white rounded-3xl shadow-2xs border border-slate-200 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-lg font-black text-slate-800">
                    📋 Danh sách Học sinh & Bảng điểm ({activeClass.class_name} • Global Success {activeGrade})
                  </h2>
                  <p className="text-xs font-semibold text-slate-500">
                    Học sinh đăng nhập bằng <b>Mã lớp ({activeClass.class_code}) + Chọn tên + Mã PIN 4 số</b>. Phụ huynh tra cứu bằng <b>Mã HS</b>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowNewStudent((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-white font-extrabold text-sm cursor-pointer ${
                    isActiveG7
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-sky-600 hover:bg-sky-700'
                  }`}
                >
                  <UserPlus className="w-4 h-4" /> Thêm học sinh Khối {activeGrade}
                </button>
              </div>

              {/* Add Student Form */}
              {showNewStudent && (
                <form
                  onSubmit={handleCreateStudent}
                  className="mb-6 p-5 rounded-2xl bg-slate-50 border-2 border-indigo-200 space-y-4 animate-pop"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        Họ và tên học sinh:
                      </label>
                      <input
                        type="text"
                        required
                        value={stName}
                        onChange={(e) => setStName(e.target.value)}
                        placeholder="Ví dụ: Phạm Gia Huy"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        Mã PIN 4 số:
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={4}
                        pattern="[0-9]{4}"
                        value={stPin}
                        onChange={(e) => setStPin(e.target.value.replace(/\D/g, ''))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-black tracking-widest"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-1">
                        {isActiveG7 ? 'Linh vật khởi đầu:' : 'Thú cưng khởi đầu:'}
                      </label>
                      <select
                        value={stPet}
                        onChange={(e) => setStPet(e.target.value as PetType)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold"
                      >
                        {isActiveG7 ? (
                          <>
                            <option value="owl">🦉 Cú Học Bá</option>
                            <option value="phoenix">🔥 Phượng Hoàng Lửa</option>
                            <option value="wolf">🐺 Sói Băng</option>
                            <option value="dragon">🐉 Rồng Sấm Sét</option>
                          </>
                        ) : (
                          <>
                            <option value="dragon">🐉 Rồng Thần Nhí</option>
                            <option value="cat">🐱 Mèo Mây Nhỏ</option>
                            <option value="panda">🐼 Gấu Trúc Bư</option>
                            <option value="fox">🦊 Cáo Sao Nhỏ</option>
                          </>
                        )}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                      Chọn biểu tượng đại diện:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {(isActiveG7 ? AVATAR_CHOICES_G7 : AVATAR_CHOICES_G4).map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setStAvatar(em)}
                          className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center border-2 cursor-pointer ${
                            stAvatar === em
                              ? 'border-indigo-600 bg-white scale-110 shadow-2xs'
                              : 'border-transparent bg-white/60'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewStudent(false)}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-300 font-bold text-sm cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction}
                      className="px-6 py-2 rounded-xl bg-indigo-600 text-white font-extrabold text-sm cursor-pointer"
                    >
                      {busyAction ? 'Đang tạo...' : 'Tạo hồ sơ & Cấp mã HS'}
                    </button>
                  </div>
                </form>
              )}

              {/* Student Rows */}
              {students.length === 0 ? (
                <div className="p-8 text-center text-slate-500 font-semibold bg-slate-50 rounded-2xl">
                  Chưa có học sinh nào trong lớp này. Bấm <b>Thêm học sinh</b> ở góc phải để cấp mã PIN 4 số ngay!
                </div>
              ) : (
                <div className="space-y-4">
                  {students.map((st) => {
                    const progs = (progressByStudent[st.id] || [])
                      .slice()
                      .sort((a, b) => a.unit_number - b.unit_number);

                    const avgUnit = (u: UnitProgressRecord) =>
                      isActiveG7
                        ? Math.round(
                            (u.vocab_score +
                              (u.grammar_score || 0) +
                              u.listening_score +
                              (u.reading_score || 0) +
                              u.sentence_score +
                              u.speaking_score) /
                              6
                          )
                        : Math.round(
                            (u.vocab_score +
                              u.listening_score +
                              u.sentence_score +
                              u.speaking_score) /
                              4
                          );

                    return (
                      <div
                        key={st.id}
                        className="p-4 rounded-2xl border border-slate-200 hover:border-indigo-300 bg-slate-50/50 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="text-3xl">{st.avatar_emoji}</span>
                            <div>
                              <div className="font-black text-slate-800 text-base">
                                {st.full_name}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs font-bold mt-0.5">
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                                  Mã HS / Phụ huynh: {st.student_code}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                                  PIN đăng nhập: {st.pin_display}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-black text-amber-600">
                              ⭐ {st.stars} sao
                            </span>
                            <span className="px-3 py-1 rounded-xl bg-white border border-slate-200 text-xs font-black text-sky-700">
                              ⏱ {Math.round(st.total_study_seconds / 60)} phút
                            </span>
                            <button
                              type="button"
                              onClick={() => handleResetPin(st)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-xs font-extrabold text-slate-700 cursor-pointer"
                            >
                              <KeyRound className="w-3.5 h-3.5" /> Đổi PIN
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(st)}
                              className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                              title="Xóa học sinh"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* 4 Periodic Timed Exam Scores Strip (GK1, CK1, GK2, CK2) */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          {activeExamsCatalog.map((exDef) => {
                            const stExams = (examsByStudent[st.id] || []).filter(
                              (e) => e.exam_code === exDef.examCode
                            );
                            const bestScore =
                              stExams.length > 0
                                ? Math.max(...stExams.map((e) => Number(e.score_10)))
                                : null;
                            return (
                              <div
                                key={exDef.examCode}
                                className={`px-3 py-2 rounded-xl border flex items-center justify-between ${
                                  bestScore !== null
                                    ? 'bg-amber-50/70 border-amber-200'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <span className="font-extrabold text-slate-700">
                                  ⏱️ {exDef.shortCode}:
                                </span>
                                {bestScore !== null ? (
                                  <span className="font-black text-indigo-700">
                                    {bestScore}/10đ
                                  </span>
                                ) : (
                                  <span className="text-slate-400 font-semibold">Chưa thi</span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Dynamic Unit Progress Strip (12 Units for Grade 7; 20 Units for Grade 4) */}
                        <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-extrabold text-slate-700">
                              📚 Tiến độ {activeUnitsCatalog.length} Unit ({progs.length}/
                              {activeUnitsCatalog.length} bài đã luyện):
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400">
                              Di chuột vào ô số để xem điểm chi tiết
                            </span>
                          </div>

                          <div
                            className={`grid gap-1 ${
                              isActiveG7
                                ? 'grid-cols-6 sm:grid-cols-12'
                                : 'grid-cols-10 sm:grid-cols-20'
                            }`}
                          >
                            {activeUnitsCatalog.map((unitDef) => {
                              const found = progs.find((p) => p.unit_number === unitDef.unitNumber);
                              const avg = found ? avgUnit(found) : 0;
                              const colorCls = !found
                                ? 'bg-slate-100 text-slate-400 border-slate-200'
                                : avg >= 85
                                ? 'bg-emerald-500 text-white border-emerald-600'
                                : avg >= 60
                                ? 'bg-sky-500 text-white border-sky-600'
                                : 'bg-amber-400 text-amber-950 border-amber-500';
                              return (
                                <div
                                  key={unitDef.unitNumber}
                                  title={
                                    found
                                      ? `Unit ${unitDef.unitNumber}: ${unitDef.titleEn} — TB ${avg}đ`
                                      : `Unit ${unitDef.unitNumber}: ${unitDef.titleEn} (Chưa học)`
                                  }
                                  className={`h-7 rounded-lg border text-[11px] font-black flex items-center justify-center select-none ${colorCls}`}
                                >
                                  {unitDef.unitNumber}
                                </div>
                              );
                            })}
                          </div>

                          {progs.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-xs">
                              {progs.map((u) => {
                                const info = activeUnitsCatalog.find(
                                  (item) => item.unitNumber === u.unit_number
                                );
                                return (
                                  <div
                                    key={u.unit_number}
                                    className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-100 flex flex-wrap items-center justify-between gap-1"
                                  >
                                    <span className="font-extrabold text-slate-700">
                                      {info?.topicEmoji} U{u.unit_number}. {info?.titleEn}:
                                    </span>
                                    {isActiveG7 ? (
                                      <span className="font-bold text-slate-600">
                                        TV:<b>{u.vocab_score}</b> • NP:<b>{u.grammar_score || 0}</b>{' '}
                                        • Nghe:<b>{u.listening_score}</b> • Đọc:
                                        <b>{u.reading_score || 0}</b> • Câu:
                                        <b>{u.sentence_score}</b> • Nói:<b>{u.speaking_score}</b>{' '}
                                        (TB: <b className="text-emerald-600">{avgUnit(u)}</b>)
                                      </span>
                                    ) : (
                                      <span className="font-bold text-slate-600">
                                        TV:<b>{u.vocab_score}</b> • Nghe:<b>{u.listening_score}</b>{' '}
                                        • Câu:<b>{u.sentence_score}</b> • Nói:
                                        <b>{u.speaking_score}</b> (TB:{' '}
                                        <b className="text-emerald-600">{avgUnit(u)}</b>)
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Teacher Note to Parent */}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={noteDrafts[st.id] ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))
                            }
                            placeholder="Nhập nhận xét gửi tới Sổ liên lạc Phụ huynh..."
                            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveNote(st)}
                            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold shrink-0 cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" /> Lưu nhận xét
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="p-10 bg-white rounded-3xl border border-slate-200 text-center">
            <p className="font-extrabold text-slate-700">
              Thầy/Cô chưa có lớp học nào. Hãy bấm <b>Tạo lớp mới</b> ở trên để chọn Khối 4 hoặc Khối 7 nhé!
            </p>
          </div>
        )}

        {/* Speech & AI Upgrade Architecture Card */}
        <div className="bg-gradient-to-r from-sky-50 to-indigo-50 rounded-3xl border border-sky-200 p-5 flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-slate-800 text-sm sm:text-base">
                Bộ máy Giọng nói & AI (Hỗ trợ cả Tiểu học & THCS)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                Miễn phí 100%
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-600 mt-1">
              Ứng dụng sử dụng <b>Web Speech API</b> miễn phí để đọc từ vựng, câu mẫu, đoạn văn Reading Lớp 7 và nhận diện chấm phát âm. Tầng <code>speechAiService.ts</code> đã sẵn sàng tích hợp <b>Gemini API</b> cho tính năng Hội thoại AI đóng vai và chấm chữa viết tự luận khi nâng cấp giai đoạn 2.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
