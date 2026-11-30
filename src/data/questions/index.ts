import { Question, SubjectId } from '../../types/mpi';
import { BAHASA_INDONESIA_QUESTIONS } from './bahasaIndonesia';
import { MATEMATIKA_QUESTIONS } from './matematika';
import { IPAS_QUESTIONS } from './ipas';
import { BAHASA_INGGRIS_QUESTIONS } from './bahasaInggris';
import { PJOK_QUESTIONS } from './pjok';
import { BAHASA_JAWA_QUESTIONS } from './bahasaJawa';
import { KKA_QUESTIONS } from './kka';
import { PENDIDIKAN_PANCASILA_QUESTIONS } from './pendidikanPancasila';
import { SENI_BUDAYA_QUESTIONS } from './seniBudaya';
import { PAI_QUESTIONS } from './pai';
import { PAK_QUESTIONS } from './pak';

export const BASE_QUESTIONS_BY_SUBJECT: Record<SubjectId, Question[]> = {
  'bahasa-indonesia': BAHASA_INDONESIA_QUESTIONS,
  matematika: MATEMATIKA_QUESTIONS,
  ipas: IPAS_QUESTIONS,
  'bahasa-inggris': BAHASA_INGGRIS_QUESTIONS,
  'pendidikan-pancasila': PENDIDIKAN_PANCASILA_QUESTIONS,
  'seni-budaya': SENI_BUDAYA_QUESTIONS,
  pjok: PJOK_QUESTIONS,
  pai: PAI_QUESTIONS,
  pak: PAK_QUESTIONS,
  'bahasa-jawa': BAHASA_JAWA_QUESTIONS,
  kka: KKA_QUESTIONS,
};

export const ALL_BASE_QUESTIONS: Question[] = [
  ...BAHASA_INDONESIA_QUESTIONS,
  ...MATEMATIKA_QUESTIONS,
  ...IPAS_QUESTIONS,
  ...BAHASA_INGGRIS_QUESTIONS,
  ...PENDIDIKAN_PANCASILA_QUESTIONS,
  ...SENI_BUDAYA_QUESTIONS,
  ...PJOK_QUESTIONS,
  ...PAI_QUESTIONS,
  ...PAK_QUESTIONS,
  ...BAHASA_JAWA_QUESTIONS,
  ...KKA_QUESTIONS,
];

export function getQuestionsBySubject(
  subjectId: SubjectId,
  customQuestions: Question[] = []
): Question[] {
  const base = BASE_QUESTIONS_BY_SUBJECT[subjectId] ?? [];
  const extras = customQuestions.filter((q) => q.subjectId === subjectId);
  return [...base, ...extras].sort((a, b) => a.number - b.number);
}

export function getSubjectTopics(
  subjectId: SubjectId,
  customQuestions: Question[] = []
): string[] {
  const questions = getQuestionsBySubject(subjectId, customQuestions);
  return Array.from(new Set(questions.map((q) => q.materi)));
}

export function getKisiKisiSummary(subjectId: SubjectId) {
  const questions = BASE_QUESTIONS_BY_SUBJECT[subjectId] ?? [];
  const byType = {
    PG: questions.filter((q) => q.type === 'PG').length,
    PGK_MCMA: questions.filter((q) => q.type === 'PGK_MCMA').length,
    PGK_KATEGORI: questions.filter((q) => q.type === 'PGK_KATEGORI').length,
  };
  const byLevel = {
    L1: questions.filter((q) => q.levelKognitif === 'L1').length,
    L2: questions.filter((q) => q.levelKognitif === 'L2').length,
    L3: questions.filter((q) => q.levelKognitif === 'L3').length,
    L4: questions.filter((q) => q.levelKognitif === 'L4').length,
  };
  return {
    total: questions.length,
    byType,
    byLevel,
    topics: Array.from(new Set(questions.map((q) => q.materi))),
  };
}
