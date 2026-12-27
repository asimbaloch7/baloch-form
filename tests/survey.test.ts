import { describe, expect, it } from 'vitest';
import { initialAnswers, isEmail, normalizeEmail, parseSurvey, researchAnswers, validateStep, type SurveyAnswers } from '../supabase/functions/_shared/survey';
import { csvCell, fromPakistanTime, toPakistanTime } from '../src/lib/format';

const valid: SurveyAnswers = {
  ...initialAnswers, level: 'university', institution: 'government', ageGroup: '18plus',
  problem: 'Announcements are scattered across many class groups.', frequency: 'daily', severity: 4,
  impacts: ['time'], timeLoss: '15to30', workarounds: ['manual'], resolution: 'partly', gap: 'The information is fragmented.',
  email: ' Student@example.com ', acceptedRules: true,
};

describe('survey validation', () => {
  it('accepts a complete valid survey', () => expect(parseSurvey(valid)?.errors).toEqual({}));
  it('requires a level, institution and age group', () => expect(Object.keys(validateStep(initialAnswers, 1))).toEqual(['level', 'institution', 'ageGroup']));
  it('requires guardian permission for under-18 participants', () => {
    expect(validateStep({ ...valid, ageGroup: 'under18' }, 1).guardianPermission).toBeTruthy();
    expect(validateStep({ ...valid, ageGroup: 'under18', guardianPermission: true }, 1)).toEqual({});
  });
  it('allows honest no-problem answers without forcing a fabricated problem', () => {
    const a = { ...initialAnswers, level: 'matric', institution: 'private', ageGroup: 'under18', guardianPermission: true, noProblem: true, email: 'guardian@example.com', acceptedRules: true } as SurveyAnswers;
    expect(parseSurvey(a)?.errors).toEqual({});
    expect(researchAnswers({ ...valid, noProblem: true }).problem).toBe('');
    expect(researchAnswers({ ...valid, noProblem: true }).severity).toBe(0);
  });
  it('rejects malformed request fields', () => {
    expect(parseSurvey({ ...valid, severity: '4' })).toBeNull();
    expect(parseSurvey({ ...valid, workarounds: null })).toBeNull();
    expect(parseSurvey({ ...valid, guardianPermission: 'true' })).toBeNull();
    expect(parseSurvey({ ...valid, level: 'not-a-level' })?.errors.level).toBeTruthy();
  });
  it('requires a real-format email and explicit agreement', () => {
    expect(validateStep({ ...valid, email: 'not-an-email', acceptedRules: false }, 5)).toMatchObject({ email: expect.any(String), acceptedRules: expect.any(String) });
    expect(normalizeEmail(valid.email)).toBe('student@example.com');
    expect(isEmail(normalizeEmail(valid.email))).toBe(true);
  });
  it('rejects out-of-range severity and contradictory workarounds', () => {
    expect(validateStep({ ...valid, severity: 6 }, 3).severity).toBeTruthy();
    expect(validateStep({ ...valid, workarounds: ['none', 'manual'] }, 4).workarounds).toBeTruthy();
    expect(validateStep({ ...valid, workarounds: ['none'] }, 4).resolution).toBeTruthy();
  });
  it('keeps email and agreement out of research records', () => {
    const result = researchAnswers(valid);
    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('acceptedRules');
    expect(result.problem).toBe(valid.problem);
  });
});
describe('utilities', () => {
  it('uses Pakistan time consistently', () => {
    expect(fromPakistanTime('2026-12-28T10:00')).toBe('2026-12-28T05:00:00.000Z');
    expect(toPakistanTime('2026-12-28T05:00:00.000Z')).toBe('2026-12-28T10:00');
  });
  it('escapes formula injection and quotes in CSV', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell('He said "hello"')).toBe('"He said ""hello"""');
    expect(csvCell('  +SUM(1,2)')).toBe('"\'  +SUM(1,2)"');
  });
});
