import { AlertCircle, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';

export function Alert({ children }: { children: ReactNode }) {
  return <div className="alert" role="alert"><AlertCircle size={18}/><span>{children}</span></div>;
}
export function Loading({ children = 'Loading…' }: { children?: ReactNode }) {
  return <div className="loading" role="status"><LoaderCircle className="spin" size={20}/>{children}</div>;
}
