import type { SurveyAnswers, Errors } from '../../../supabase/functions/_shared/survey';
import { levels, institutions, frequencies, impacts, timeLosses, workarounds, resolutions } from '../../../supabase/functions/_shared/survey';
import { useLanguage } from '../../components/Language';
import { Link } from 'react-router-dom';
import { Gift, LockKeyhole } from 'lucide-react';
import { Choices, Field, TextArea } from './SurveyFields';

type Update = <K extends keyof SurveyAnswers>(key: K, value: SurveyAnswers[K]) => void;
type Props = { a: SurveyAnswers; update: Update; errors: Errors; reward: number };
function toggle<T>(values: T[], item: T): T[] {
  return values.includes(item) ? values.filter((v) => v !== item) : [...values, item];
}

export function BackgroundStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    <Field title={t('What is your current education level?', 'آپ کی موجودہ تعلیمی سطح کیا ہے؟')} error={errors.level}>
      <Choices options={levels} value={a.level} onChange={(v) => update('level', v)}/>
    </Field>
    <Field title={t('What type of institution do you attend?', 'آپ کس قسم کے ادارے میں پڑھتے ہیں؟')} error={errors.institution}>
      <Choices compact options={institutions} value={a.institution} onChange={(v) => update('institution', v)}/>
    </Field>
    <Field title={t('City or district (optional)', 'شہر یا ضلع (اختیاری)')} error={errors.district}>
      <input className="text-input" aria-label="City or district" value={a.district} maxLength={100} onChange={(e) => update('district', e.target.value)} placeholder={t('e.g. Peshawar', 'مثلاً پشاور')}/>
    </Field>
    <Field title={t('Which age group are you in?', 'آپ کس عمر کے گروپ میں ہیں؟')} error={errors.ageGroup}>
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
    <Field title={t('Think about the last seven days. What was the most frustrating problem you faced as a student?', 'گزشتہ سات دنوں کے بارے میں سوچیں۔ طالب علم کی حیثیت سے آپ کو سب سے زیادہ پریشان کن مسئلہ کیا پیش آیا؟')}
      hint={t('Describe a real experience. What happened, and why was it difficult? Do not include names or other personal details.', 'حقیقی تجربہ بتائیں: کیا ہوا اور کیوں مشکل تھا؟ نام یا ذاتی معلومات شامل نہ کریں۔')} error={errors.problem}>
      {!a.noProblem && <TextArea value={a.problem} onChange={(v) => update('problem', v)} max={1200} label="Describe your problem" placeholder={t('Describe what happened…', 'بتائیں کیا ہوا…')}/>}
    </Field>
    <label className="checkbox-line neutral"><input type="checkbox" checked={a.noProblem} onChange={(e) => update('noProblem', e.target.checked)}/>
      {t('I did not experience a significant problem.', 'مجھے کوئی اہم مسئلہ پیش نہیں آیا۔')}</label>
    <p className="field-hint">{t('Honest answers, including no problem, are equally eligible for the draw.', 'ایماندار جوابات، بشمول کوئی مسئلہ نہ ہونا، قرعہ اندازی کے لیے برابر اہل ہیں۔')}</p>
  </>;
}

export function ImpactStep({ a, update, errors }: Props) {
  const { t } = useLanguage();
  return <>
    <Field title={t('How frequently do you face this problem?', 'آپ کو یہ مسئلہ کتنی بار پیش آتا ہے؟')} error={errors.frequency}>
      <Choices compact options={frequencies} value={a.frequency} onChange={(v) => update('frequency', v)}/>
    </Field>
    <Field title={t('How much does it affect your daily life?', 'یہ آپ کی روزمرہ زندگی کو کتنا متاثر کرتا ہے؟')} error={errors.severity}>
      <div className="severity-scale" role="group" aria-label="Problem severity">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={a.severity === n} onClick={() => update('severity', n)} className={a.severity === n ? 'selected' : ''}>{n}</button>)}</div>
      <div className="scale-labels"><span>{t('Minor inconvenience', 'معمولی مشکل')}</span><span>{t('Major disruption', 'شدید مشکل')}</span></div>
    </Field>
    <Field title={t('What does this problem cost you?', 'اس مسئلے کی وجہ سے آپ کو کیا نقصان ہوتا ہے؟')} hint={t('Select all that apply.', 'تمام متعلقہ اختیارات منتخب کریں۔')} error={errors.impacts}>
      <Choices compact multiple options={impacts} value={a.impacts} onChange={(v) => update('impacts', toggle(a.impacts, v))}/>
    </Field>
    <Field title={t('How much time do you typically lose each time?', 'ہر بار عموماً کتنا وقت ضائع ہوتا ہے؟')} error={errors.timeLoss}>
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
      <TextArea value={a.gap} onChange={(v) => update('gap', v)} max={800} label="Remaining gap" placeholder={t('Tell us why current approaches do not work…', 'بتائیں موجودہ طریقے کیوں کام نہیں کرتے…')}/>
    </Field>}
  </>;
}

export function FinalStep({ a, update, errors, reward }: Props) {
  const { t } = useLanguage();
  return <>
    {!a.noProblem && <Field title={t('If this problem were solved, how would your life improve? (Optional)', 'اگر یہ مسئلہ حل ہو جائے تو آپ کی زندگی کیسے بہتر ہوگی؟ (اختیاری)')} error={errors.desiredOutcome}>
      <TextArea value={a.desiredOutcome} onChange={(v) => update('desiredOutcome', v)} max={800} label="Desired outcome" placeholder={t('Describe the outcome you want…', 'اپنا مطلوبہ نتیجہ بتائیں…')}/>
    </Field>}
    <label className="checkbox-line neutral"><input type="checkbox" checked={a.interestedInTesting} onChange={(e) => update('interestedInTesting', e.target.checked)}/>
      {t('I would be interested in testing a future solution (optional research question).', 'میں مستقبل کے حل کو آزمانے میں دلچسپی رکھتا ہوں (اختیاری سوال)۔')}</label>
    <div className="reward-callout"><Gift size={30}/><div><strong>{t('Automatically enter the draw', 'قرعہ اندازی میں خودکار شرکت')}</strong><p>{t('One eligible entry wins', 'ایک اہل شریک جیتے گا')} Rs. {reward.toLocaleString()}.</p></div></div>
    <Field title={a.ageGroup === 'under18' ? t('Guardian email address', 'سرپرست کی ای میل') : t('Your email address', 'آپ کی ای میل')} hint={t('Use a real email so we can contact you if you win. One response per email. No confirmation email is sent.', 'درست ای میل دیں تاکہ جیتنے کی صورت میں آپ سے رابطہ ہو سکے۔ فی ای میل ایک جواب۔ تصدیقی ای میل نہیں بھیجی جائے گی۔')} error={errors.email}>
      <input className="text-input" type="email" autoComplete="email" aria-label="Email address" value={a.email} maxLength={254} onChange={(e) => update('email', e.target.value)} placeholder="you@example.com" dir="ltr"/>
    </Field>
    <Field title={t('Consent', 'رضامندی')} error={errors.acceptedRules}>
      <label className="checkbox-line"><input type="checkbox" checked={a.acceptedRules} onChange={(e) => update('acceptedRules', e.target.checked)}/>
      <span>{t('I agree to the', 'میں متفق ہوں')} <Link to="/privacy" target="_blank">{t('privacy notice', 'رازداری کا نوٹس')}</Link> {t('and', 'اور')} <Link to="/rules" target="_blank">{t('prize draw rules', 'قرعہ اندازی کے اصول')}</Link>.</span></label>
    </Field>
    <p className="field-hint inline-note"><LockKeyhole size={15}/>{t('We keep your contact information separate from research answers.', 'رابطے کی معلومات تحقیقی جوابات سے الگ رکھی جاتی ہیں۔')}</p>
  </>;
}
