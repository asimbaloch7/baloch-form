import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { KeyRound, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { configured, getAdminClient, adminStorageKey } from '../../lib/config';
import { checkAdminSession, isAccessError } from '../../lib/api';
import { Alert, Loading } from '../../components/Status';

// Fetch the dashboard chunk only after the API authorizes the current session.
const Dashboard = lazy(() => import('./Dashboard').then((module) => ({ default: module.Dashboard })));
type Authorization = { token: string; status: 'allowed' | 'denied' | 'unavailable' };

export function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authorization, setAuthorization] = useState<Authorization | null>(null);
  const [retry, setRetry] = useState(0);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const accessToken = session?.access_token ?? '';

  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void getAdminClient().then((client) => {
      if (cancelled) return;
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
        // Do not call another Auth method inside the Auth callback.
        setSession(nextSession);
        setAuthReady(true);
      });
      unsubscribe = () => subscription.unsubscribe();
    }).catch(() => {
      if (!cancelled) { setAuthError('Unable to initialize sign-in.'); setAuthReady(true); }
    });
    return () => { cancelled = true; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    let sequence = 0;
    async function authorize() {
      const current = ++sequence;
      try {
        const result = await checkAdminSession(accessToken);
        if (!cancelled && current === sequence)
          setAuthorization({ token: accessToken, status: result.authorized === true ? 'allowed' : 'denied' });
      } catch (error) {
        if (!cancelled && current === sequence)
          setAuthorization({ token: accessToken, status: isAccessError(error) ? 'denied' : 'unavailable' });
      }
    }
    void authorize();
    const timer = window.setInterval(() => void authorize(), 60000);
    const onFocus = () => void authorize();
    window.addEventListener('focus', onFocus);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener('focus', onFocus); };
  }, [accessToken, retry]);

  const denyAccess = useCallback(() => {
    setAuthorization({ token: accessToken, status: 'denied' });
  }, [accessToken]);

  async function login(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setAuthError('');
    try {
      const client = await getAdminClient();
      const result = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      setPassword('');
    } catch { setAuthError('Unable to sign in. Check your credentials.'); }
    finally { setBusy(false); }
  }
  async function signOut() {
    // Hide private content immediately, even if the remote sign-out fails.
    setAuthorization(null);
    setSession(null);
    setPassword('');
    setAuthError('');
    try {
      const { error } = await (await getAdminClient()).auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      // If the provider is offline, clear our tab-local session and reload the login route.
      window.sessionStorage.removeItem(adminStorageKey);
      window.location.replace('/admin');
    }
  }

  if (!configured) return <div className="container narrow page-space"><Alert>Admin access is not configured.</Alert><Link to="/" className="secondary-link">Back to home</Link></div>;
  if (!authReady) return <div className="container page-space"><Loading>Checking session…</Loading></div>;

  // A valid Supabase session alone never grants access. Pair approval with its exact token.
  if (accessToken && authorization?.token !== accessToken)
    return <div className="container page-space"><Loading>Checking admin authorization…</Loading></div>;

  if (accessToken && authorization?.status !== 'allowed') return <div dir="ltr" className="container narrow page-space">
    <section className="form-card admin-login">
      <h1>{authorization?.status === 'denied' ? 'Access denied' : 'Admin verification unavailable'}</h1>
      <p>{authorization?.status === 'denied' ? 'This account is not an authorized administrator.' : 'We could not verify your permissions. No private data has been loaded.'}</p>
      {authorization?.status === 'unavailable' && <button className="button outline" onClick={() => { setAuthorization(null); setRetry((v) => v + 1); }}>Retry authorization</button>}
      <button className="button primary" onClick={() => void signOut()}>Sign out</button>
      <Link to="/" className="secondary-link">Back to home</Link>
    </section>
  </div>;

  return <div dir="ltr" className="admin-root">
    {accessToken && authorization?.status === 'allowed' ? <div className="container page-space admin-container">
      <div className="admin-header"><div><span className="eyebrow">Baloch Coder / Research workspace</span><h1>Survey dashboard</h1></div>
      <button className="button outline" onClick={() => void signOut()}><LogOut size={17}/>Sign out</button></div>
      <Suspense fallback={<Loading/>}><Dashboard onAccessDenied={denyAccess}/></Suspense>
    </div> : <div className="container narrow page-space"><section className="form-card admin-login">
      <KeyRound className="success-icon" size={36}/><h1>Admin sign in</h1><p>Authorized organizer accounts only.</p>
      <form onSubmit={(e) => void login(e)}>
        <label className="input-label">Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className="text-input"/></label>
        <label className="input-label">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="text-input"/></label>
        {authError && <Alert>{authError}</Alert>}
        <button className="button primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </section></div>}
  </div>;
}
