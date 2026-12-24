export type GradeLevel = 4 | 7;

export type SkillType =
  | 'vocabulary'
  | 'grammar'
  | 'listening'
  | 'reading'
  | 'sentence'
  | 'speaking';

export type PetType = 'dragon' | 'cat' | 'panda' | 'fox' | 'owl' | 'wolf' | 'phoenix';

export interface VocabItem {
  id: string;
  word: string;
  ipa: string;
  meaningVi: string;
  emoji: string;
  colorClass: string;
  exampleEn: string;
  exampleVi: string;
}

export interface GrammarQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface GrammarSection {
  topicTitle: string;
  summaryNotes: {
    rule: string;
    example: string;
  }[];
  questions: GrammarQuestion[];
}

export interface ReadingQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface ReadingSection {
  title: string;
  passage: string;
  glossaryVi: string;
  questions: ReadingQuestion[];
}

export interface ListeningQuestion {
  id: string;
  audioText: string;
  promptVi: string;
  options: {
    id: string;
    label: string;
    emoji: string;
    subLabel?: string;
  }[];
  correctOptionId: string;
}

export interface SentenceQuestion {
  id: string;
  meaningVi: string;
  emoji: string;
  correctSentence: string;
  words: string[];
}

export interface SpeakingQuestion {
  id: string;
  targetText: string;
  ipaHint: string;
  meaningVi: string;
  emoji: string;
  tipVi: string;
}

export interface UnitCurriculum {
  gradeLevel?: GradeLevel;
  unitNumber: number;
  bookVolume: 1 | 2;
  titleEn: string;
  titleVi: string;
  topicEmoji: string;
  themeGradient: string;
  keyPatterns: string[];
  isUnlockedInMvp: boolean;
  vocabulary: VocabItem[];
  grammar?: GrammarSection;
  listening: ListeningQuestion[];
  reading?: ReadingSection;
  sentences: SentenceQuestion[];
  speaking: SpeakingQuestion[];
}

export interface StudentRecord {
  id: number;
  class_id: number;
  class_code: string;
  class_name: string;
  grade_level?: GradeLevel;
  teacher_user_id: string;
  student_user_id: string;
  student_code: string;
  full_name: string;
  avatar_emoji: string;
  pin_display?: string;
  stars: number;
  diamonds: number;
  streak_days: number;
  last_active_date: string | null;
  total_study_seconds: number;
  teacher_note: string;
  created_at: string;
}

export interface VirtualPetRecord {
  id?: number;
  student_id: number;
  student_user_id?: string;
  teacher_user_id?: string;
  pet_type: PetType;
  pet_name: string;
  level: number;
  exp: number;
  hunger: number;
  happiness: number;
  equipped_hat: string;
  unlocked_items: string[];
}

export interface UnitProgressRecord {
  id?: number;
  student_id: number;
  student_user_id?: string;
  teacher_user_id?: string;
  unit_number: number;
  vocab_score: number;
  grammar_score?: number;
  listening_score: number;
  reading_score?: number;
  sentence_score: number;
  speaking_score: number;
  stars_earned: number;
  completed_skills: SkillType[];
  study_seconds: number;
  last_studied_at: string;
}

export interface SkillAttemptRecord {
  id?: number;
  unit_number: number;
  skill_type: SkillType;
  score: number;
  correct_count: number;
  total_questions: number;
  duration_seconds: number;
  created_at: string;
}

export interface BadgeDefinition {
  code: string;
  title: string;
  description: string;
  emoji: string;
  color: string;
}

export interface ClassRecord {
  id: number;
  teacher_user_id: string;
  class_code: string;
  class_name: string;
  grade_level?: GradeLevel;
  school_year: string;
  created_at: string;
}

export type ExamQuestionCategory =
  | 'listening'
  | 'phonetics'
  | 'vocab_grammar'
  | 'reading'
  | 'communication';

export interface ExamQuestion {
  id: string;
  category: ExamQuestionCategory;
  sectionLabelVi: string;
  audioText?: string;
  readingPassage?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface ExamPaper {
  examCode: string;
  shortCode: 'GK1' | 'CK1' | 'GK2' | 'CK2';
  gradeLevel: GradeLevel;
  semester: 1 | 2;
  examType: 'midterm' | 'final';
  title: string;
  scopeVi: string;
  durationMinutes: number;
  themeGradient: string;
  questions: ExamQuestion[];
}

export interface ExamResultRecord {
  id?: number;
  student_id: number;
  student_user_id?: string;
  teacher_user_id?: string;
  grade_level: GradeLevel;
  exam_code: string;
  exam_title: string;
  score_10: number;
  correct_count: number;
  total_questions: number;
  duration_seconds: number;
  time_limit_seconds: number;
  created_at: string;
}
