import { useCallback, useEffect, useState } from 'react';
import type { Campaign } from '../../supabase/functions/_shared/contracts';
import { getCampaign } from './api';

export function useCampaign() {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setCampaign(await getCampaign()); setError(''); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to load campaign.'); }
  }, []);
  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [refresh]);
  return { campaign, error, refresh };
}
