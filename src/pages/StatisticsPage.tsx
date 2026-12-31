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
    <h1 className="page-title">{t('Participation', 'شرکت')}</h1>
    {error ? <Alert>{error}</Alert> : !campaign ? <Loading/> : <section className="stats-card">
      <UsersRound size={38}/><strong aria-live="polite">{campaign.count.toLocaleString()}</strong>
      <h2>{t('Student responses', 'طلبہ کے جوابات')}</h2>
      <button className="button outline" onClick={() => void refresh()}><RefreshCw size={16}/>{t('Refresh count', 'کاؤنٹر اپ ڈیٹ کریں')}</button>
      <hr/><p>{t('Survey closes', 'سروے کا اختتام')}: {formatDate(campaign.closesAt)} PKT</p>
      {campaign.status === 'active' && campaign.submissionMode === 'direct' && <Link className="button primary" to="/">{t('Take the survey', 'سروے بھریں')}<ArrowRight size={17}/></Link>}
    </section>}
  </div>;
}
