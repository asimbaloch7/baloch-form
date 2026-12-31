import type { SurveyAnswers, Errors } from '../../../supabase/functions/_shared/survey';
import { levels, institutions, frequencies, impacts, timeLosses, workarounds, resolutions } from '../../../supabase/functions/_shared/survey';
import { useLanguage } from '../../components/Language';
import { Link } from 'react-router-dom';
import { Choices, Field, TextArea } from './SurveyFields';

type Update = <K extends keyof SurveyAnswers>(key: K, value: SurveyAnswers[K]) => void;
type Props = { a: SurveyAnswers; update: Update; errors: Errors };
function toggle<T>(values: T[], item: T): T[] {
  return values.includes(item) ? values.filter((v) => v !== item) : [...values, item];
}

export function BackgroundStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    <Field title={t('Education level', 'تعلیمی سطح')} error={errors.level}>
      <Choices compact options={levels} value={a.level} onChange={(v) => update('level', v)}/>
    </Field>
    <Field title={t('Institution type', 'ادارے کی قسم')} error={errors.institution}>
      <Choices compact options={institutions} value={a.institution} onChange={(v) => update('institution', v)}/>
    </Field>
    <Field title={t('City or district (optional)', 'شہر یا ضلع (اختیاری)')} error={errors.district}>
      <input className="text-input" aria-label="City or district" value={a.district} maxLength={100} onChange={(e) => update('district', e.target.value)} placeholder={t('e.g. Peshawar', 'مثلاً پشاور')}/>
    </Field>
    <Field title={t('Age group', 'عمر کا گروپ')} error={errors.ageGroup}>
      <Choices compact options={['under18', '18plus'] as const} value={a.ageGroup} onChange={(v) => { update('ageGroup', v); update('guardianPermission', false); }}/>
    </Field>
    {a.ageGroup === 'under18' && <Field title={t('Guardian permission', 'سرپرست کی اجازت')} error={errors.guardianPermission}>
      <label className="checkbox-line"><input type="checkbox" checked={a.guardianPermission} onChange={(e) => update('guardianPermission', e.target.checked)}/>
        {t('I have permission from my parent or guardian to participate and use their email for the draw.', 'میرے والدین یا سرپرست نے شرکت اور ان کی ای میل استعمال کرنے کی اجازت دی ہے۔')}</label>
    </Field>}
  </>;
}

export function ProblemStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    <Field title={t('What was your biggest student-life problem in the last 7 days?', 'گزشتہ 7 دنوں میں بطور طالب علم آپ کو سب سے بڑا مسئلہ کیا پیش آیا؟')}
      hint={t('What happened and why was it difficult? Do not include personal details.', 'کیا ہوا اور کیوں مشکل تھا؟ ذاتی معلومات شامل نہ کریں۔')} error={errors.problem}>
      {!a.noProblem && <TextArea value={a.problem} onChange={(v) => update('problem', v)} max={1200} label="Describe your problem" placeholder={t('Describe what happened…', 'بتائیں کیا ہوا…')}/>}
    </Field>
    <label className="checkbox-line neutral"><input type="checkbox" checked={a.noProblem} onChange={(e) => update('noProblem', e.target.checked)}/>
      {t('I did not experience a significant problem.', 'مجھے کوئی اہم مسئلہ پیش نہیں آیا۔')}</label>
    <p className="field-hint">{t('No problem? You can still enter the draw.', 'کوئی مسئلہ نہیں؟ آپ پھر بھی قرعہ اندازی میں شامل ہو سکتے ہیں۔')}</p>
  </>;
}

export function ImpactStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    <Field title={t('How often does it happen?', 'یہ کتنی بار ہوتا ہے؟')} error={errors.frequency}>
      <Choices compact options={frequencies} value={a.frequency} onChange={(v) => update('frequency', v)}/>
    </Field>
    <Field title={t('How serious is it?', 'یہ کتنا سنگین ہے؟')} error={errors.severity}>
      <div className="severity-scale" role="group" aria-label="Problem severity">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={a.severity === n} onClick={() => update('severity', n)} className={a.severity === n ? 'selected' : ''}>{n}</button>)}</div>
      <div className="scale-labels"><span>{t('Minor inconvenience', 'معمولی مشکل')}</span><span>{t('Major disruption', 'شدید مشکل')}</span></div>
    </Field>
    <Field title={t('What does this problem cost you?', 'اس مسئلے کی وجہ سے آپ کو کیا نقصان ہوتا ہے؟')} hint={t('Select all that apply.', 'تمام متعلقہ اختیارات منتخب کریں۔')} error={errors.impacts}>
      <Choices compact multiple options={impacts} value={a.impacts} onChange={(v) => update('impacts', toggle(a.impacts, v))}/>
    </Field>
    <Field title={t('How much time do you lose each time?', 'ہر بار کتنا وقت ضائع ہوتا ہے؟')} error={errors.timeLoss}>
      <Choices compact options={timeLosses} value={a.timeLoss} onChange={(v) => update('timeLoss', v)}/>
    </Field>
  </>;
}

export function SolutionStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  function choose(v: (typeof workarounds)[number]) {
    const next = v === 'none' ? (a.workarounds.includes('none') ? [] : ['none'] as typeof a.workarounds) : toggle(a.workarounds.filter((x) => x !== 'none'), v);
    update('workarounds', next);
    if (next.includes('none')) update('resolution', 'not_at_all');
  }
  return <>
    <Field title={t('How do you currently deal with it?', 'آپ اس مسئلے سے کیسے نمٹتے ہیں؟')} hint={t('Select all that apply.', 'تمام متعلقہ اختیارات منتخب کریں۔')} error={errors.workarounds}>
      <Choices multiple options={workarounds} value={a.workarounds} onChange={choose}/>
    </Field>
    {a.workarounds.includes('app') && <Field title={t('App or website name (optional)', 'ایپ یا ویب سائٹ کا نام (اختیاری)')} error={errors.existingTool}>
      <input className="text-input" aria-label="App or website name" value={a.existingTool} maxLength={100} onChange={(e) => update('existingTool', e.target.value)}/>
    </Field>}
    <Field title={t('Does your current approach solve it?', 'کیا آپ کا موجودہ طریقہ مسئلے کو حل کرتا ہے؟')} error={errors.resolution}>
      <Choices compact options={a.workarounds.includes('none') ? ['not_at_all'] : resolutions} value={a.resolution} onChange={(v) => update('resolution', v)}/>
    </Field>
    {a.resolution !== 'fully' && <Field title={t('What is still missing?', 'ابھی کیا کمی ہے؟')} error={errors.gap}>
      <TextArea value={a.gap} onChange={(v) => update('gap', v)} max={800} label="Remaining gap" placeholder={t('What is missing…', 'کیا کمی ہے…')}/>
    </Field>}
  </>;
}

export function FinalStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    {!a.noProblem && <Field title={t('How would a solution help you? (Optional)', 'حل سے آپ کو کیا فائدہ ہوگا؟ (اختیاری)')} error={errors.desiredOutcome}>
      <TextArea value={a.desiredOutcome} onChange={(v) => update('desiredOutcome', v)} max={800} label="Desired outcome" placeholder={t('Describe the outcome you want…', 'اپنا مطلوبہ نتیجہ بتائیں…')}/>
    </Field>}
    <label className="checkbox-line neutral"><input type="checkbox" checked={a.interestedInTesting} onChange={(e) => update('interestedInTesting', e.target.checked)}/>
      {t('I would test a future solution (optional).', 'میں مستقبل میں کوئی حل آزمانا چاہوں گا (اختیاری)۔')}</label>
    <Field title={a.ageGroup === 'under18' ? t('Guardian email address', 'سرپرست کی ای میل') : t('Your email address', 'آپ کی ای میل')} hint={t('Use a real email for winner contact. One response per email.', 'فاتح سے رابطے کے لیے درست ای میل دیں۔ فی ای میل ایک جواب۔')} error={errors.email}>
      <input className="text-input" type="email" autoComplete="email" aria-label="Email address" value={a.email} maxLength={254} onChange={(e) => update('email', e.target.value)} placeholder="you@example.com" dir="ltr"/>
    </Field>
    <Field title={t('Consent', 'رضامندی')} error={errors.acceptedRules}>
      <label className="checkbox-line"><input type="checkbox" checked={a.acceptedRules} onChange={(e) => update('acceptedRules', e.target.checked)}/>
      <span>{t('I agree to the', 'میں متفق ہوں')} <Link to="/privacy" target="_blank">{t('privacy notice', 'رازداری کا نوٹس')}</Link> {t('and', 'اور')} <Link to="/rules" target="_blank">{t('prize draw rules', 'قرعہ اندازی کے اصول')}</Link>.</span></label>
    </Field>
  </>;
}
