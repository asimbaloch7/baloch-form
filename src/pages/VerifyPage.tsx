import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MailCheck } from 'lucide-react';
import { request } from '../lib/api';
import { Alert } from '../components/Status';
import { useLanguage } from '../components/Language';

export function VerifyPage() {
  const [params, setParams] = useSearchParams();
  const token = params.get('token') ?? '';
  const [status, setStatus] = useState<'idle' | 'busy' | 'success'>('idle');
  const [error, setError] = useState('');
  const { t } = useLanguage();
  async function confirm() {
    setStatus('busy'); setError('');
    try { await request({ action: 'verify', token }); setStatus('success'); setParams({}, { replace: true }); }
    catch (err) { setStatus('idle'); setError(err instanceof Error ? err.message : 'Verification failed.'); }
  }
  return <div className="container narrow page-space">
    <section className="form-card centered">
      {status === 'success' ? <>
        <CheckCircle2 className="success-icon" size={48}/>
        <h1>{t('You’re entered!', 'آپ شامل ہو گئے ہیں!')}</h1>
        <p>{t('Your email is verified. Your eligible response is now included in the draw.', 'آپ کی ای میل کی تصدیق ہو گئی ہے اور آپ کا جواب قرعہ اندازی میں شامل ہے۔')}</p>
        <Link className="button primary" to="/statistics">{t('View participation', 'شرکت دیکھیں')}</Link>
      </> : <>
        <MailCheck className="success-icon" size={48}/><h1>{t('Confirm your email', 'اپنی ای میل کی تصدیق کریں')}</h1>
        <p>{t('Click below to complete verification and enter the draw. No extra registration is needed.', 'تصدیق مکمل کرنے اور قرعہ اندازی میں شامل ہونے کے لیے نیچے کلک کریں۔')}</p>
        {error && <Alert>{error}</Alert>}
        {!/^[0-9a-f]{64}$/.test(token) ? <Alert>{t('This verification link is missing its token.', 'تصدیقی لنک نامکمل ہے۔')}</Alert> :
          <button className="button primary" disabled={status === 'busy'} onClick={() => void confirm()}>{status === 'busy' ? t('Verifying…', 'تصدیق ہو رہی ہے…') : t('Confirm email', 'ای میل کی تصدیق کریں')}</button>}
        <Link to="/resend" className="secondary-link">{t('Request a new verification link', 'نیا تصدیقی لنک حاصل کریں')}</Link>
      </>}
    </section>
  </div>;
}
