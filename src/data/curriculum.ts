import { GradeLevel, UnitCurriculum } from '../types';
import { UNITS_1_TO_5 } from './unitsBook1a';
import { UNITS_6_TO_10 } from './unitsBook1b';
import { UNITS_11_TO_15 } from './unitsBook2a';
import { UNITS_16_TO_20 } from './unitsBook2b';
import { GRADE7_UNITS_1_TO_6 } from './grade7Sem1';
import { GRADE7_UNITS_7_TO_12 } from './grade7Sem2';

export const GLOBAL_SUCCESS_4_UNITS: UnitCurriculum[] = [
  ...UNITS_1_TO_5,
  ...UNITS_6_TO_10,
  ...UNITS_11_TO_15,
  ...UNITS_16_TO_20,
];

export const GLOBAL_SUCCESS_7_UNITS: UnitCurriculum[] = [
  ...GRADE7_UNITS_1_TO_6,
  ...GRADE7_UNITS_7_TO_12,
];

export function getCurriculumByGrade(gradeLevel: GradeLevel = 4): UnitCurriculum[] {
  return gradeLevel === 7 ? GLOBAL_SUCCESS_7_UNITS : GLOBAL_SUCCESS_4_UNITS;
}
