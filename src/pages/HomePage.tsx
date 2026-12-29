import { ArrowRight, Clock3, Gift, UsersRound, ShieldCheck, MessageCircle, Lightbulb, GraduationCap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../components/Language';
import { useCampaign } from '../lib/useCampaign';
import { formatDate, pkr } from '../lib/format';
import { Alert } from '../components/Status';

export function HomePage() {
  const { t } = useLanguage();
  const { campaign, error } = useCampaign();
  const active = campaign?.status === 'active' && campaign.submissionMode === 'direct';
  return <div className="container home-page">
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow"><span className="status-dot"/>{t('A student research initiative', 'طلبہ کے لیے تحقیقی مہم')}</span>
        <h1>{t('Student life isn’t easy.', 'طالب علم کی زندگی آسان نہیں۔')}<br/><em>{t('Let’s make it better.', 'آئیں اسے بہتر بنائیں۔')}</em></h1>
        <p>{t('Tell us what challenges you face in your daily student life. Your real experiences can help Baloch Coder discover meaningful problems and build better digital solutions.', 'اپنی روزمرہ تعلیمی زندگی کے مسائل ہمیں بتائیں۔ آپ کے حقیقی تجربات بہتر ڈیجیٹل حل بنانے میں ہماری مدد کریں گے۔')}</p>
        <div className="hero-actions">
          {active ? <Link to="/survey" className="button primary">{t('Start the 5-minute survey', 'پانچ منٹ کا سروے شروع کریں')}<ArrowRight size={20}/></Link>
            : <span className="button disabled">{(campaign || error) ? t('Survey currently unavailable', 'سروے فی الحال دستیاب نہیں') : t('Loading campaign…', 'مہم لوڈ ہو رہی ہے…')}</span>}
          <Link to="/statistics" className="secondary-link">{t('View participation', 'شرکت دیکھیں')}<ArrowRight size={16}/></Link>
        </div>
        {error && <Alert>{error}</Alert>}
        {campaign?.status === 'scheduled' && <p className="field-hint">{t('Survey opens', 'سروے کا آغاز')}: {formatDate(campaign.opensAt)} PKT</p>}
        <div className="mini-notes"><span><ShieldCheck size={17}/>{t('Private responses', 'خفیہ جوابات')}</span><span><Clock3 size={17}/>{t('About 5 minutes', 'تقریباً 5 منٹ')}</span></div>
      </div>
      <div className="hero-panel">
        <div className="panel-top"><span className="status-pill"><span className="status-dot"/>{active ? t('Survey open', 'سروے کھلا ہے') : t('Campaign status', 'مہم کی حیثیت')}</span><GraduationCap size={26} strokeWidth={1.5}/></div>
        <div className="panel-main">
          <span className="gift-circle"><Gift size={38} strokeWidth={1.6}/></span>
          <span className="panel-label">{t('One lucky participant wins', 'ایک خوش نصیب شریک کو انعام')}</span>
          <strong className="prize">{campaign ? pkr(campaign.reward) : '—'}</strong>
          <p>{t('Every eligible submission automatically enters the draw.', 'ہر اہل جواب خود بخود قرعہ اندازی میں شامل ہوگا۔')}</p>
        </div>
        <div className="panel-counter"><UsersRound size={25}/><div><strong>{campaign?.count.toLocaleString() ?? '—'}</strong><span>{t('Student responses', 'طلبہ کے جوابات')}</span></div><Link to="/statistics" aria-label="View participation"><ArrowRight size={20}/></Link></div>
        {campaign && <div className="panel-date">{t('Closes', 'اختتام')}: {formatDate(campaign.closesAt)} PKT</div>}
      </div>
    </section>
    <section className="how-section">
      <div className="section-heading"><h2>{t('Small effort. Real impact.', 'چھوٹی کوشش، حقیقی اثر۔')}</h2><p>{t('For matric, intermediate and university students.', 'میٹرک، انٹرمیڈیٹ اور یونیورسٹی کے طلبہ کے لیے۔')}</p></div>
      <div className="how-grid">
        {[
          { Icon: MessageCircle, title: t('Share your experience', 'اپنا تجربہ بتائیں'), description: t('Describe a real problem you have faced, rather than choosing from a list of ideas.', 'اپنی زندگی کے حقیقی مسئلے کے بارے میں بتائیں۔') },
          { Icon: Lightbulb, title: t('Help us find the gap', 'مسئلے کا حل تلاش کرنے میں مدد'), description: t('Explain what you already try and what still does not work.', 'موجودہ حل اور ان کی خامیوں کے بارے میں بتائیں۔') },
          { Icon: Gift, title: t('Enter the draw', 'قرعہ اندازی میں شامل ہوں'), description: t('Submit a valid response with your email to enter automatically.', 'اپنی ای میل کے ساتھ اہل جواب جمع کریں اور خودکار طور پر شامل ہوں۔') },
        ].map(({ Icon, title, description }) => <article className="how-card" key={title}><span className="how-icon"><Icon size={23}/></span><h3>{title}</h3><p>{description}</p></article>)}
      </div>
    </section>
  </div>;
}

