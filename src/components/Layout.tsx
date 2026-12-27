import { Link, NavLink, Outlet } from 'react-router-dom';
import { MessageSquareText, Globe2, ShieldCheck } from 'lucide-react';
import { useLanguage } from './Language';

export function Layout() {
  const { language, toggle, t } = useLanguage();
  return <div className="shell">
    <header className="site-header">
      <div className="container header-inner">
        <Link className="brand" to="/" aria-label="Student Voice home">
          <span className="brand-icon"><MessageSquareText size={23} strokeWidth={2.4}/></span>
          <span dir="ltr"><strong>Student Voice<span className="brand-dot">.</span></strong><small>by Baloch Coder</small></span>
        </Link>
        <nav aria-label={t('Main navigation', 'مرکزی نیویگیشن')}>
          <NavLink to="/statistics">{t('Participation', 'شرکت')}</NavLink>
          <button className="language" onClick={toggle}><Globe2 size={16}/>{language === 'en' ? 'اردو' : 'English'}</button>
        </nav>
      </div>
    </header>
    <main className="site-main"><Outlet/></main>
    <footer>
      <div className="container footer-inner">
        <span><ShieldCheck size={16}/>{t('Individual responses stay private.', 'انفرادی جوابات خفیہ رہیں گے۔')}</span>
        <div><Link to="/privacy">{t('Privacy', 'رازداری')}</Link><Link to="/rules">{t('Draw rules', 'قرعہ اندازی کے اصول')}</Link><Link to="/admin">Admin</Link></div>
        <span>© {new Date().getFullYear()} Baloch Coder</span>
      </div>
    </footer>
  </div>;
}
