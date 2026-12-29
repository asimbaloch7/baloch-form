import { Link } from 'react-router-dom';
import { UsersRound, ArrowRight, RefreshCw } from 'lucide-react';
import { useCampaign } from '../lib/useCampaign';
import { useLanguage } from '../components/Language';
import { Alert, Loading } from '../components/Status';
import { formatDate } from '../lib/format';

export function StatisticsPage() {
  const { t } = useLanguage();
  const { campaign, error, refresh } = useCampaign();
  return <div className="container narrow page-space">
    <span className="eyebrow"><span className="status-dot"/>{t('Public participation', 'عوامی شرکت')}</span>
    <h1 className="page-title">{t('Every voice counts.', 'ہر آواز اہم ہے۔')}</h1>
    <p className="lede">{t('This read-only counter shows accepted survey submissions. Individual answers and contact details are never shown here.', 'یہ کاؤنٹر جمع شدہ اہل جوابات دکھاتا ہے۔ انفرادی جوابات اور رابطے کی تفصیلات ظاہر نہیں کی جاتیں۔')}</p>
    {error ? <Alert>{error}</Alert> : !campaign ? <Loading/> : <section className="stats-card">
      <UsersRound size={38}/><strong aria-live="polite">{campaign.count.toLocaleString()}</strong>
      <h2>{t('Student responses', 'طلبہ کے جوابات')}</h2>
      <p>{t('Automatically refreshes every minute.', 'ہر منٹ خودکار طور پر اپ ڈیٹ ہوتا ہے۔')}</p>
      <button className="button outline" onClick={() => void refresh()}><RefreshCw size={16}/>{t('Refresh count', 'کاؤنٹر اپ ڈیٹ کریں')}</button>
      <hr/><p>{t('Survey closes', 'سروے کا اختتام')}: {formatDate(campaign.closesAt)} PKT</p>
      {campaign.status === 'active' && campaign.submissionMode === 'direct' && <Link className="button primary" to="/survey">{t('Take the survey', 'سروے بھریں')}<ArrowRight size={17}/></Link>}
    </section>}
  </div>;
}
