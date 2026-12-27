import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { normalizeEmail, isEmail } from '../../supabase/functions/_shared/survey';
import { useLanguage } from '../components/Language';
import { Turnstile } from '../components/Turnstile';
import { Alert } from '../components/Status';
import { request } from '../lib/api';
import { configured } from '../lib/config';

export function ResendPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [widgetKey, setWidgetKey] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const onSecurityError = useCallback(() => { setToken(''); setError('Security check failed. Reload and try again.'); }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const normalized = normalizeEmail(email);
    if (!isEmail(normalized) || !token) {
      setError(t('Enter a valid email and complete the security check.', 'درست ای میل درج کریں اور سیکیورٹی چیک مکمل کریں۔'));
      return;
    }
    setBusy(true); setError('');
    try {
      await request({ action: 'resend', email: normalized, turnstileToken: token });
      setSent(true); setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request a new link.');
      setToken(''); setWidgetKey((k) => k + 1);
    } finally { setBusy(false); }
  }
  return <div className="container narrow page-space"><section className="form-card">
    <MailCheck className="success-icon" size={40}/>
    <h1>{t('Request a new verification link', 'نیا تصدیقی لنک حاصل کریں')}</h1>
    {sent ? <><p>{t('If there is an eligible pending submission, we will send a new link. Check your spam folder. Wait at least a minute between requests.', 'اگر کوئی اہل زیر التوا جواب موجود ہے تو نیا لنک بھیجا جائے گا۔ اسپام فولڈر چیک کریں۔ درخواستوں کے درمیان کم از کم ایک منٹ انتظار کریں۔')}</p><Link to="/" className="button outline">{t('Back to home', 'ہوم پر واپس')}</Link></> :
    !configured ? <Alert>{t('Email verification is not configured.', 'ای میل کی تصدیق دستیاب نہیں۔')}</Alert> :
    <form onSubmit={(e) => void submit(e)}>
      <label className="input-label">{t('Email used in your survey', 'سروے میں استعمال کی گئی ای میل')}
        <input className="text-input" type="email" required value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} dir="ltr"/>
      </label>
      <Turnstile key={widgetKey} onToken={setToken} onError={onSecurityError}/>
      {error && <Alert>{error}</Alert>}
      <button className="button primary" disabled={busy}>{busy ? t('Requesting…', 'درخواست جاری ہے…') : t('Request verification email', 'تصدیقی ای میل کی درخواست کریں')}</button>
    </form>}
  </section></div>;
}
