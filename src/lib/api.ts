import type { ApiRequest, Campaign, AdminOverview } from '../../supabase/functions/_shared/contracts';
import { anonymousKey, backendUrl, configured, getAdminClient } from './config';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export const isAccessError = (error: unknown) =>
  error instanceof ApiError && (error.status === 401 || error.status === 403);

/** An explicit access token is used by the initial session authorization check. */
export async function request<T>(payload: ApiRequest, accessToken?: string): Promise<T> {
  if (!configured) throw new ApiError(503, 'The site is not configured yet. Please contact the organizer.');
  const admin = payload.action.startsWith('admin.');
  let token = accessToken;
  if (admin && !token) {
    const client = await getAdminClient();
    const { data, error } = await client.auth.getSession();
    token = data.session?.access_token;
    if (error || !token) throw new ApiError(401, 'Admin sign-in required.');
  }
  const response = await fetch(backendUrl, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(30000),
    headers: {
      'Content-Type': 'application/json',
      apikey: anonymousKey,
      Authorization: `Bearer ${admin ? token : anonymousKey}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.');
  return data as T;
}
export const getCampaign = () => request<Campaign>({ action: 'campaign' });
export const getOverview = () => request<AdminOverview>({ action: 'admin.overview' });
export const checkAdminSession = (accessToken: string) => request<{ authorized: true }>({ action: 'admin.session' }, accessToken);
