import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CircleCheck, Gift, UsersRound } from 'lucide-react';
import { initialAnswers, validateStep, type SurveyAnswers, type Errors } from '../../../supabase/functions/_shared/survey';
import { useCampaign } from '../../lib/useCampaign';
import { formatDate, pkr } from '../../lib/format';
import { useLanguage } from '../../components/Language';
import { BackgroundStep, ProblemStep, ImpactStep, SolutionStep, FinalStep } from './SurveySteps';
import { request } from '../../lib/api';
import { Turnstile } from '../../components/Turnstile';
import { Alert, Loading } from '../../components/Status';

const stepNames = [
  ['About you', 'آپ کے بارے میں'], ['Your problem', 'آپ کا مسئلہ'],
  ['Its impact', 'مسئلے کا اثر'], ['Current solutions', 'موجودہ حل'], ['Final step', 'آخری مرحلہ'],
] as const;

export function SurveyPage() {
  const { t, language } = useLanguage();
  const { campaign, error: loadError, refresh } = useCampaign();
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
    <p>{t('Your first eligible response enters the draw automatically. No email confirmation needed.', 'آپ کا پہلا اہل جواب خود بخود قرعہ اندازی میں شامل ہوگا۔ ای میل کی تصدیق ضروری نہیں۔')}</p>
    <Link className="secondary-link" to="/statistics">{t('View participation', 'شرکت دیکھیں')}<ArrowRight size={17}/></Link>
  </section></div>;
  if (loadError || !campaign) return <div className="container survey-page">
    <section className="form-card">
      {loadError ? <><Alert>{loadError}</Alert><button className="button outline" onClick={() => void refresh()}>{t('Try again', 'دوبارہ کوشش کریں')}</button></> : <Loading>{t('Loading survey…', 'سروے لوڈ ہو رہا ہے…')}</Loading>}
    </section>
  </div>;
  if (campaign.status !== 'active' || campaign.submissionMode !== 'direct') return <div className="container survey-page">
    <section className="form-card centered">
      <h1>{campaign.status === 'scheduled' ? t('Survey opens soon', 'سروے جلد شروع ہوگا') : campaign.status === 'closed' || campaign.status === 'completed' ? t('Survey is closed', 'سروے بند ہو چکا ہے') : t('Survey is not open yet', 'سروے ابھی شروع نہیں ہوا')}</h1>
      {campaign.status === 'scheduled' && <p>{formatDate(campaign.opensAt)} PKT</p>}
      <p>{campaign.count.toLocaleString()} {t('student responses', 'طلبہ کے جوابات')}</p>
      <Link className="button outline" to="/statistics">{t('View participation', 'شرکت دیکھیں')}<ArrowRight size={17}/></Link>
    </section>
  </div>;

  const props = { a, update, errors };
  const StepHeading = step === 1 ? 'h2' : 'h1';
  return <div className="container survey-page">
    {step === 1 && <section className="survey-intro" aria-labelledby="survey-title">
      <h1 id="survey-title">{t('Student survey', 'طلبہ کا سروے')}</h1>
      <p>{t('Help us solve real student problems. About 5 minutes.', 'طلبہ کے حقیقی مسائل حل کرنے میں ہماری مدد کریں۔ تقریباً 5 منٹ۔')}</p>
      <div className="survey-meta">
        <span className="survey-prize"><Gift size={17}/>{t('One winner:', 'ایک فاتح:')} <strong dir="ltr">{pkr(campaign.reward)}</strong></span>
        <span className="survey-count" aria-live="polite"><UsersRound size={17}/><strong>{campaign.count.toLocaleString()}</strong> {t('responses', 'جوابات')}</span>
      </div>
      <div className="survey-dates">
        <span>{t('Closes', 'اختتام')}: {formatDate(campaign.closesAt)} PKT</span>
        <span>{t('Draw', 'قرعہ اندازی')}: {formatDate(campaign.drawAt)} PKT</span>
      </div>
    </section>}
    <section className="form-card survey-card">
      <div className="progress-label">{t('Step', 'مرحلہ')} {step} / 5</div>
      <div className="progress-track" role="progressbar" aria-label={t('Survey progress', 'سروے کی پیش رفت')} aria-valuemin={0} aria-valuemax={5} aria-valuenow={step}><div style={{ width: `${step * 20}%` }}/></div>
      <StepHeading className="step-heading" ref={heading} tabIndex={-1}>{stepNames[step - 1][language === 'en' ? 0 : 1]}</StepHeading>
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
