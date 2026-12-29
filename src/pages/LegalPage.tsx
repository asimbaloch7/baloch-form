import { Link } from 'react-router-dom';
import { useCampaign } from '../lib/useCampaign';
import { Alert, Loading } from '../components/Status';
import { useLanguage } from '../components/Language';
import { defaultPolicySettings, generatePolicyDocuments } from '../features/admin/policy';

export function LegalPage({ kind }: { kind: 'privacy' | 'rules' }) {
  const { t, language } = useLanguage();
  const { campaign, error } = useCampaign();
  const privacy = kind === 'privacy';
  const approved = campaign?.legal;
  const draft = generatePolicyDocuments(defaultPolicySettings);
  const documents = approved ?? draft;
  const text = privacy ? (language === 'en' ? documents.privacyEn : documents.privacyUr) : (language === 'en' ? documents.rulesEn : documents.rulesUr);
  return <article className="container narrow page-space legal">
    <Link to="/" className="secondary-link">{t('Back to home', 'ہوم پر واپس')}</Link>
    <h1 className="page-title">{privacy ? t('Privacy notice', 'رازداری کا نوٹس') : t('Prize draw rules', 'قرعہ اندازی کے اصول')}</h1>
    {error ? <Alert>{t('Unable to load the current policy. Try again before participating.', 'موجودہ پالیسی لوڈ نہیں ہو سکی۔ شرکت سے پہلے دوبارہ کوشش کریں۔')}</Alert>
      : !campaign ? <Loading/>
      : <>
        <p className="policy-copy">{text}</p>
        {approved ? <p className="field-hint">{t('Policy version', 'پالیسی ورژن')}: {campaign.termsVersion}</p>
          : <p className="notice">{t('Draft notice: the organizer must review and finalize these terms before launch.', 'مسودہ: منتظم آغاز سے پہلے ان شرائط کا جائزہ لے اور حتمی شکل دے۔')}</p>}
        <p><a href="https://balochcoder.com/contact" target="_blank" rel="noreferrer">Baloch Coder</a></p>
      </>}
  </article>;
}
