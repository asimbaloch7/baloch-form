import { useEffect, useRef } from 'react';
import { turnstileSiteKey } from '../lib/config';

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string;
      remove: (id: string) => void;
    };
  }
}
let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { scriptPromise = null; script.remove(); reject(new Error('Security check could not load.')); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function Turnstile({ onToken, onError }: { onToken: (token: string) => void; onError: () => void }) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    let widget: string | undefined;
    void loadScript().then(() => {
      if (cancelled || !element.current || !window.turnstile) return;
      widget = window.turnstile.render(element.current, {
        sitekey: turnstileSiteKey, callback: onToken,
        'expired-callback': () => onToken(''), 'error-callback': onError,
        action: 'student-survey', theme: 'light',
      });
    }).catch(() => { if (!cancelled) onError(); });
    return () => { cancelled = true; if (widget) window.turnstile?.remove(widget); };
  }, [onToken, onError]);
  return <div ref={element} className="security-check"/>;
}
