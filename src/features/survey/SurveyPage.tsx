import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CircleCheck, ShieldCheck } from 'lucide-react';
import { initialAnswers, validateStep, type SurveyAnswers, type Errors } from '../../../supabase/functions/_shared/survey';
import { useCampaign } from '../../lib/useCampaign';
import { useLanguage } from '../../components/Language';
import { BackgroundStep, ProblemStep, ImpactStep, SolutionStep, FinalStep } from './SurveySteps';
import { request } from '../../lib/api';
import { Turnstile } from '../../components/Turnstile';
import { Alert, Loading } from '../../components/Status';

const stepNames = [
  ['About you', 'آپ کے بارے میں'], ['Your problem', 'آپ کا مسئلہ'],
  ['The impact', 'مسئلے کا اثر'], ['Current solutions', 'موجودہ حل'], ['Final step', 'آخری مرحلہ'],
] as const;

export function SurveyPage() {
  const { t, language } = useLanguage();
  const { campaign, error: loadError } = useCampaign();
  const [a, setAnswers] = useState<SurveyAnswers>({ ...initialAnswers });
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [widgetKey, setWidgetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const onSecurityError = useCallback(() => { setToken(''); setError('Security check failed. Please reload and try again.'); }, []);
  function update<K extends keyof SurveyAnswers>(key: K, value: SurveyAnswers[K]) {
    setAnswers((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
  }
  function goTo(next: number) {
    setStep(next); setErrors({}); setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => heading.current?.focus(), 20);
  }
  async function next() {
    const stepErrors = validateStep(a, step);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length) {
      setError(t('Please review the highlighted questions.', 'نمایاں سوالات کا جائزہ لیں۔'));
      return;
    }
    if (step < 5) { goTo(step === 2 && a.noProblem ? 5 : step + 1); return; }
    if (!campaign || campaign.status !== 'active' || campaign.submissionMode !== 'direct') { setError('The campaign is closed.'); return; }
    if (!token) { setError('Complete the security check before submitting.'); return; }
    setBusy(true); setError('');
    try {
      await request({ action: 'submit', answers: a, turnstileToken: token, termsVersion: campaign.termsVersion });
      setSent(true);
      setAnswers({ ...initialAnswers });
      setToken('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed. Please try again.');
      setToken(''); setWidgetKey((key) => key + 1);
    } finally { setBusy(false); }
  }
  if (sent) return <div className="container narrow page-space"><section className="form-card centered"><CircleCheck className="success-icon" size={52}/>
    <h1>{t('Thank you for participating!', 'شرکت کرنے کا شکریہ!')}</h1>
    <p>{t('Your submission is complete. If this is your first eligible response using this email, it is recorded and automatically entered in the draw. No email confirmation is needed.', 'آپ کا جواب جمع ہو گیا ہے۔ اگر اس ای میل سے یہ پہلا اہل جواب ہے تو اسے ریکارڈ کرکے خود بخود قرعہ اندازی میں شامل کیا گیا ہے۔ ای میل کی تصدیق ضروری نہیں۔')}</p>
    <Link className="secondary-link" to="/statistics">{t('View participation', 'شرکت دیکھیں')}<ArrowRight size={17}/></Link>
  </section></div>;
  if (loadError || !campaign || campaign.status !== 'active' || campaign.submissionMode !== 'direct') return <div className="container narrow page-space">
    {loadError ? <Alert>{loadError}</Alert> : !campaign ? <Loading/> : <section className="form-card"><h1>{t('Survey is not accepting responses', 'سروے جوابات قبول نہیں کر رہا')}</h1><Link className="button outline" to="/">{t('Back home', 'ہوم پر واپس')}</Link></section>}
  </div>;
  const props = { a, update, errors, reward: campaign.reward };
  return <div className="container survey-layout page-space">
    <aside className="survey-sidebar">
      <Link to="/" className="secondary-link"><ArrowLeft size={16}/>{t('Back to home', 'ہوم پر واپس')}</Link>
      <h2>{t('Your experience matters.', 'آپ کا تجربہ اہم ہے۔')}</h2>
      <p>{t('Real answers help us identify real problems. There are no right or wrong responses.', 'حقیقی جوابات ہمیں حقیقی مسائل سمجھنے میں مدد دیتے ہیں۔ کوئی جواب درست یا غلط نہیں۔')}</p>
      <ol className="steps-list">{stepNames.map((name, index) => <li key={name[0]} className={step === index + 1 ? 'current' : step > index + 1 ? 'complete' : ''}><span>{index + 1}</span>{name[language === 'en' ? 0 : 1]}</li>)}</ol>
      <div className="sidebar-privacy"><ShieldCheck size={20}/><span>{t('Your individual answers remain private.', 'آپ کے انفرادی جوابات خفیہ رہیں گے۔')}</span></div>
    </aside>
    <section className="form-card survey-card">
      <div className="progress-label"><span>{t('Step', 'مرحلہ')} {step} / 5</span><span>{step * 20}%</span></div>
      <div className="progress-track"><div style={{ width: `${step * 20}%` }}/></div>
      <h1 ref={heading} tabIndex={-1}>{stepNames[step - 1][language === 'en' ? 0 : 1]}</h1>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void next(); }}>
        {step === 1 && <BackgroundStep {...props}/>}
        {step === 2 && <ProblemStep {...props}/>}
        {step === 3 && <ImpactStep {...props}/>}
        {step === 4 && <SolutionStep {...props}/>}
        {step === 5 && <FinalStep {...props}/>}
        {step === 5 && <Turnstile key={widgetKey} onToken={setToken} onError={onSecurityError}/>}
        {error && <Alert>{error}</Alert>}
        <div className="form-actions">
          {step > 1 ? <button type="button" className="button outline" disabled={busy} onClick={() => goTo(step === 5 && a.noProblem ? 2 : step - 1)}><ArrowLeft size={17}/>{t('Back', 'واپس')}</button> : <span/>}
          <button type="submit" className="button primary" disabled={busy}>{busy ? t('Submitting…', 'جمع ہو رہا ہے…') : step === 5 ? t('Submit & enter draw', 'جمع کریں اور قرعہ اندازی میں شامل ہوں') : t('Continue', 'آگے بڑھیں')}<ArrowRight size={18}/></button>
        </div>
      </form>
    </section>
  </div>;
}
