import { useId, type ReactNode } from 'react';
import { labels } from '../../../supabase/functions/_shared/survey';
import { useLanguage } from '../../components/Language';

export function Field({ title, hint, error, children }: { title: string; hint?: string; error?: string; children: ReactNode }) {
  const { t } = useLanguage();
  return <fieldset className="field">
    <legend>{title}</legend>
    {hint && <p className="field-hint">{hint}</p>}
    {children}
    {error && <p className="field-error" role="alert">{t(error, 'براہ کرم اس سوال کا درست جواب دیں۔')}</p>}
  </fieldset>;
}

export function Choices<T extends string>({ options, value, onChange, multiple = false, compact = false }:
  { options: readonly T[]; value: T | '' | readonly T[]; onChange: (value: T) => void; multiple?: boolean; compact?: boolean }) {
  const id = useId();
  const { language } = useLanguage();
  return <div className={`choices ${compact ? 'compact' : ''}`}>
    {options.map((option) => {
      const checked = Array.isArray(value) ? value.includes(option) : value === option;
      return <label key={option} className={`choice ${checked ? 'selected' : ''}`}>
        <input name={id} type={multiple ? 'checkbox' : 'radio'} checked={checked} onChange={() => onChange(option)}/>
        <span>{labels[option]?.[language] ?? option}</span>
      </label>;
    })}
  </div>;
}

export function TextArea({ value, onChange, max, placeholder, label }: { value: string; onChange: (v: string) => void; max: number; placeholder: string; label: string }) {
  return <div className="textarea-wrap">
    <textarea aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} rows={4} placeholder={placeholder}/>
    <span className="character-count">{value.length}/{max}</span>
  </div>;
}
