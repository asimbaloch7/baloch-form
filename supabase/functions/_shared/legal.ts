/** Organizer-authored, bilingual plain text. Never render this content as HTML. */
export interface LegalDocuments {
  privacyEn: string;
  privacyUr: string;
  rulesEn: string;
  rulesUr: string;
}
export const legalFields = ['privacyEn', 'privacyUr', 'rulesEn', 'rulesUr'] as const;
export const maxLegalLength = 4000;
export function parseLegalDocuments(input: unknown): LegalDocuments | null {
  if (!input || typeof input !== 'object') return null;
  const value = input as Record<string, unknown>;
  const result = {} as LegalDocuments;
  for (const key of legalFields) {
    const text = value[key];
    if (typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (trimmed.length < 40 || trimmed.length > maxLegalLength || trimmed.includes('[') || trimmed.includes(']')) return null;
    result[key] = trimmed;
  }
  return result;
}
