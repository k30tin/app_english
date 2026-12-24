import { ExamPaper, GradeLevel } from '../types';
import { EXAMS_GRADE_4 } from './examsGrade4';
import { EXAMS_GRADE_7 } from './examsGrade7';

export { EXAMS_GRADE_4, EXAMS_GRADE_7 };

export function getExamsByGrade(gradeLevel: GradeLevel = 4): ExamPaper[] {
  return gradeLevel === 7 ? EXAMS_GRADE_7 : EXAMS_GRADE_4;
}
