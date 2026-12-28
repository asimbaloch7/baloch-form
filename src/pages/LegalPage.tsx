import { Link } from 'react-router-dom';
import { useCampaign } from '../lib/useCampaign';
import { Alert, Loading } from '../components/Status';
import { useLanguage } from '../components/Language';

export function LegalPage({ kind }: { kind: 'privacy' | 'rules' }) {
  const { t, language } = useLanguage();
  const { campaign, error } = useCampaign();
  const privacy = kind === 'privacy';
  const approved = campaign?.legal;
  const text = approved ? (privacy ? (language === 'en' ? approved.privacyEn : approved.privacyUr) : (language === 'en' ? approved.rulesEn : approved.rulesUr)) : null;
  return <article className="container narrow page-space legal">
    <Link to="/" className="secondary-link">{t('Back to home', 'ہوم پر واپس')}</Link>
    <h1 className="page-title">{privacy ? t('Privacy notice', 'رازداری کا نوٹس') : t('Prize draw rules', 'قرعہ اندازی کے اصول')}</h1>
    {error ? <Alert>{t('Unable to load the current policy. Try again before participating.', 'موجودہ پالیسی لوڈ نہیں ہو سکی۔ شرکت سے پہلے دوبارہ کوشش کریں۔')}</Alert>
      : !campaign ? <Loading/>
      : text ? <>
        <p className="policy-copy">{text}</p>
        <p className="field-hint">{t('Policy version', 'پالیسی ورژن')}: {campaign.termsVersion}</p>
        <p><a href="https://balochcoder.com/contact" target="_blank" rel="noreferrer">Baloch Coder</a></p>
      </> : <>{privacy ? <>
      <h2>{t('What we collect', 'ہم کیا جمع کرتے ہیں')}</h2>
      <p>{t('Education level, institution type, age group, optional district, answers about student challenges, and an email for verification and prize contact. Please do not include names, roll numbers, phone numbers, or sensitive personal details in your answers.', 'تعلیمی سطح، ادارے کی قسم، عمر کا گروپ، اختیاری ضلع، تعلیمی مسائل کے جوابات اور تصدیق و انعام کے لیے ای میل۔ اپنے جوابات میں نام، رول نمبر، فون نمبر یا حساس ذاتی معلومات شامل نہ کریں۔')}</p>
      <h2>{t('How we use it', 'معلومات کا استعمال')}</h2>
      <p>{t('We use responses to understand student problems. Contact information is kept separately and is not included in public statistics or research exports. The email is used for verification and contacting the winner, not marketing.', 'جوابات تعلیمی مسائل سمجھنے کے لیے استعمال ہوتے ہیں۔ رابطے کی معلومات الگ رکھی جاتی ہیں اور عوامی اعداد و شمار یا تحقیقی برآمدات میں شامل نہیں ہوتیں۔ ای میل تصدیق اور فاتح سے رابطے کے لیے ہے، تشہیر کے لیے نہیں۔')}</p>
      <h2>{t('Students under 18', '18 سال سے کم طلبہ')}</h2>
      <p>{t('Students under 18 need appropriate guardian permission and should use their guardian’s email with permission. Participation should be voluntary.', '18 سال سے کم طلبہ کو سرپرست کی اجازت اور ان کی اجازت سے ان کی ای میل استعمال کرنے کی ضرورت ہے۔ شرکت رضاکارانہ ہے۔')}</p>
      <h2>{t('Retention and contact', 'ریکارڈ اور رابطہ')}</h2>
      <p>{t('The draft retention policy is to delete individual survey answers and contact information after the campaign closes, the team finalizes a project idea, and the prize process is resolved. Only non-identifying aggregate research summaries may remain. Use the organizer’s website for privacy questions or deletion requests.', 'مسودہ پالیسی کے مطابق مہم کے اختتام، ٹیم کی جانب سے منصوبے کا آئیڈیا حتمی ہونے اور انعام سے متعلق امور مکمل ہونے پر انفرادی سروے کے جوابات اور رابطے کی معلومات حذف کی جائیں گی۔ صرف ناقابلِ شناخت مجموعی تحقیقی خلاصے باقی رکھے جا سکتے ہیں۔ رازداری یا حذف کرنے کی درخواست کے لیے منتظم کی ویب سائٹ استعمال کریں۔')} <a href="https://balochcoder.com/contact" target="_blank" rel="noreferrer">Baloch Coder</a>.</p>
    </> : <>
      <p>{t('No purchase or payment is required. One eligible verified email per campaign is permitted in this first version. All valid entries have the same chance, regardless of survey answers.', 'خریداری یا ادائیگی ضروری نہیں۔ پہلے ورژن میں فی مہم ایک اہل تصدیق شدہ ای میل کی اجازت ہے۔ تمام اہل شرکاء کے امکانات برابر ہیں۔')}</p>
      <p>{t('Entries must be submitted and verified before closing. An administrator can run one recorded random draw after the scheduled draw time. One winner receives the advertised prize.', 'جوابات اختتام سے پہلے جمع اور تصدیق ہونا ضروری ہیں۔ مقررہ وقت کے بعد ایک ریکارڈ شدہ بے ترتیب قرعہ اندازی ہوگی۔ ایک فاتح کو اعلان کردہ انعام ملے گا۔')}</p>
      <p>{t('The organizer will contact the winner using their verified email. Do not pay anyone to claim the prize. Guardian permission is required for students under 18.', 'منتظم فاتح سے تصدیق شدہ ای میل کے ذریعے رابطہ کرے گا۔ انعام لینے کے لیے کسی کو ادائیگی نہ کریں۔ 18 سال سے کم طلبہ کے لیے سرپرست کی اجازت ضروری ہے۔')}</p>
      <p>{t('Campaign dates and the prize amount appear on the home page. The draw is subject to finalized eligibility and claim rules before launch.', 'مہم کی تاریخیں اور انعام کی رقم ہوم پیج پر ہیں۔ آغاز سے پہلے اہلیت اور دعوے کے حتمی اصول طے ہوں گے۔')}</p>
    </>}
    <p className="notice">{t('Draft notice: the organizer must review and finalize these terms before launch.', 'مسودہ: منتظم آغاز سے پہلے ان شرائط کا جائزہ لے اور حتمی شکل دے۔')}</p>
    </>}
  </article>;
}

