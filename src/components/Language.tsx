import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Language } from '../../supabase/functions/_shared/survey';

const LanguageContext = createContext<{ language: Language; toggle: () => void; t: (en: string, ur: string) => string }>({
  language: 'en', toggle: () => undefined, t: (en) => en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
  }, [language]);
  return <LanguageContext.Provider value={{
    language, toggle: () => setLanguage((l) => l === 'en' ? 'ur' : 'en'),
    t: (en, ur) => language === 'en' ? en : ur,
  }}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
