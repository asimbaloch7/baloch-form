/** Shared research model: used by both the browser and the server. */
export type Language = 'en' | 'ur';
export type Localized = { en: string; ur: string };
export const levels = ['matric', 'intermediate', 'university'] as const;
export const institutions = ['government', 'private', 'other'] as const;
export const frequencies = ['daily', 'several_week', 'weekly', 'monthly', 'rarely'] as const;
export const impacts = ['time', 'money', 'academics', 'opportunities', 'stress', 'other'] as const;
export const timeLosses = ['under15', '15to30', '30to60', 'over60', 'not_applicable'] as const;
export const workarounds = ['app', 'people', 'manual', 'online', 'none', 'other'] as const;
export const resolutions = ['fully', 'partly', 'not_at_all'] as const;

type Choice<T extends readonly string[]> = T[number];
export interface SurveyAnswers {
  level: Choice<typeof levels> | '';
  institution: Choice<typeof institutions> | '';
  district: string;
  ageGroup: 'under18' | '18plus' | '';
  guardianPermission: boolean;
  noProblem: boolean;
  problem: string;
  frequency: Choice<typeof frequencies> | '';
  severity: number;
  impacts: Choice<typeof impacts>[];
  timeLoss: Choice<typeof timeLosses> | '';
  workarounds: Choice<typeof workarounds>[];
  existingTool: string;
  resolution: Choice<typeof resolutions> | '';
  gap: string;
  desiredOutcome: string;
  interestedInTesting: boolean;
  email: string;
  acceptedRules: boolean;
}

export const initialAnswers: SurveyAnswers = {
  level: '', institution: '', district: '', ageGroup: '', guardianPermission: false,
  noProblem: false, problem: '', frequency: '', severity: 0, impacts: [], timeLoss: '',
  workarounds: [], existingTool: '', resolution: '', gap: '', desiredOutcome: '',
  interestedInTesting: false, email: '', acceptedRules: false,
};

export const labels: Record<string, Localized> = {
  matric: { en: 'Matric (Class 9–10)', ur: 'میٹرک (جماعت 9–10)' },
  intermediate: { en: 'Intermediate (Class 11–12)', ur: 'انٹرمیڈیٹ (جماعت 11–12)' },
  university: { en: 'University', ur: 'یونیورسٹی' },
  government: { en: 'Public / Government', ur: 'سرکاری' },
  private: { en: 'Private', ur: 'نجی' },
  other: { en: 'Other', ur: 'دیگر' },
  under18: { en: 'Under 18', ur: '18 سال سے کم' },
  '18plus': { en: '18 or older', ur: '18 سال یا اس سے زیادہ' },
  daily: { en: 'Every day', ur: 'ہر روز' },
  several_week: { en: 'Several times a week', ur: 'ہفتے میں کئی بار' },
  weekly: { en: 'Weekly', ur: 'ہفتہ وار' },
  monthly: { en: 'Monthly', ur: 'ماہانہ' },
  rarely: { en: 'Rarely', ur: 'کبھی کبھار' },
  time: { en: 'Time', ur: 'وقت' },
  money: { en: 'Money', ur: 'پیسے' },
  academics: { en: 'Academic performance', ur: 'تعلیمی کارکردگی' },
  opportunities: { en: 'Missed opportunities', ur: 'ضائع ہونے والے مواقع' },
  stress: { en: 'Stress', ur: 'ذہنی دباؤ' },
  under15: { en: 'Under 15 minutes', ur: '15 منٹ سے کم' },
  '15to30': { en: '15–30 minutes', ur: '15–30 منٹ' },
  '30to60': { en: '30–60 minutes', ur: '30–60 منٹ' },
  over60: { en: 'More than an hour', ur: 'ایک گھنٹے سے زیادہ' },
  not_applicable: { en: 'Not applicable', ur: 'لاگو نہیں' },
  app: { en: 'Use an app or website', ur: 'ایپ یا ویب سائٹ استعمال کرتا ہوں' },
  people: { en: 'Ask teachers or students', ur: 'اساتذہ یا طلبہ سے پوچھتا ہوں' },
  manual: { en: 'Use a manual method', ur: 'دستی طریقہ استعمال کرتا ہوں' },
  online: { en: 'Search online', ur: 'آن لائن تلاش کرتا ہوں' },
  none: { en: 'I have no solution', ur: 'میرے پاس کوئی حل نہیں' },
  fully: { en: 'Completely', ur: 'مکمل طور پر' },
  partly: { en: 'Partially', ur: 'جزوی طور پر' },
  not_at_all: { en: 'Not at all', ur: 'بالکل نہیں' },
};

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
export const isEmail = (email: string): boolean =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const inChoices = (value: unknown, choices: readonly string[]): boolean =>
  typeof value === 'string' && choices.includes(value);
const validText = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length <= max;
const validChoices = (value: unknown, choices: readonly string[]): boolean =>
  Array.isArray(value) && value.every((item) => inChoices(item, choices)) &&
  new Set(value).size === value.length;

export type Errors = Partial<Record<keyof SurveyAnswers, string>>;
export function validateStep(a: SurveyAnswers, step: number): Errors {
  const e: Errors = {};
  if (step === 1) {
    if (!inChoices(a.level, levels)) e.level = 'Choose your education level.';
    if (!inChoices(a.institution, institutions)) e.institution = 'Choose your institution type.';
    if (!validText(a.district, 100)) e.district = 'Use 100 characters or fewer.';
    if (!inChoices(a.ageGroup, ['under18', '18plus'])) e.ageGroup = 'Choose your age group.';
    if (a.ageGroup === 'under18' && a.guardianPermission !== true) e.guardianPermission = 'Guardian permission is required.';
  }
  if (step === 2 && !a.noProblem && (!validText(a.problem, 1200) || a.problem.trim().length < 15))
    e.problem = 'Describe a real experience in at least 15 characters (maximum 1,200).';
  if (step === 3 && !a.noProblem) {
    if (!inChoices(a.frequency, frequencies)) e.frequency = 'Choose how often it happens.';
    if (!Number.isInteger(a.severity) || a.severity < 1 || a.severity > 5) e.severity = 'Choose a severity from 1 to 5.';
    if (!validChoices(a.impacts, impacts) || a.impacts.length === 0) e.impacts = 'Choose at least one impact.';
    if (!inChoices(a.timeLoss, timeLosses)) e.timeLoss = 'Choose the time lost.';
  }
  if (step === 4 && !a.noProblem) {
    if (!validChoices(a.workarounds, workarounds) || a.workarounds.length === 0 ||
      (a.workarounds.includes('none') && a.workarounds.length > 1)) e.workarounds = 'Choose a current approach; “no solution” must be selected alone.';
    if (!validText(a.existingTool, 100)) e.existingTool = 'Use 100 characters or fewer.';
    if (!inChoices(a.resolution, resolutions)) e.resolution = 'Choose how well your approach works.';
    if (a.workarounds.includes('none') && a.resolution !== 'not_at_all') e.resolution = 'Select “Not at all” if you have no solution.';
    if (!validText(a.gap, 800) || (a.resolution !== 'fully' && a.gap.trim().length < 5)) e.gap = 'Explain what is missing (5–800 characters).';
  }
  if (step === 5) {
    if (!a.noProblem && !validText(a.desiredOutcome, 800)) e.desiredOutcome = 'Use 800 characters or fewer.';
    if (!validText(a.email, 254) || !isEmail(normalizeEmail(a.email))) e.email = 'Enter a valid email address.';
    if (a.acceptedRules !== true) e.acceptedRules = 'Accept the privacy policy and draw rules.';
  }
  return e;
}

/** Reject malformed request bodies; copy only fields defined in the survey. */
export function parseSurvey(value: unknown): { answers: SurveyAnswers; errors: Errors } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const strings = ['level', 'institution', 'district', 'ageGroup', 'problem', 'frequency', 'timeLoss', 'existingTool', 'resolution', 'gap', 'desiredOutcome', 'email'] as const;
  if (strings.some((key) => typeof input[key] !== 'string') ||
    ['guardianPermission', 'noProblem', 'interestedInTesting', 'acceptedRules'].some((key) => typeof input[key] !== 'boolean') ||
    !Array.isArray(input.impacts) || !Array.isArray(input.workarounds) || typeof input.severity !== 'number') return null;
  const answers = Object.fromEntries(Object.keys(initialAnswers).map((key) => [key, input[key]])) as unknown as SurveyAnswers;
  const errors = Object.assign({}, ...[1, 2, 3, 4, 5].map((step) => validateStep(answers, step)));
  return { answers, errors };
}

/** Remove contact information and irrelevant conditional answers before research storage. */
export function researchAnswers(a: SurveyAnswers): Omit<SurveyAnswers, 'email' | 'acceptedRules'> {
  const { email: _email, acceptedRules: _rules, ...research } = a;
  void _email; void _rules;
  const cleaned = {
    ...research,
    district: a.district.trim(),
    problem: a.problem.trim(),
    existingTool: a.workarounds.includes('app') ? a.existingTool.trim() : '',
    gap: a.resolution === 'fully' ? '' : a.gap.trim(),
    desiredOutcome: a.desiredOutcome.trim(),
  };
  if (a.noProblem) return {
    ...cleaned, problem: '', frequency: '', severity: 0, impacts: [], timeLoss: '',
    workarounds: [], existingTool: '', resolution: '', gap: '', desiredOutcome: '',
  };
  return cleaned;
}
