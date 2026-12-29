import { describe, expect, it } from 'vitest';
import { legalFields, parseLegalDocuments } from '../supabase/functions/_shared/legal';

describe('campaign legal text', () => {
  const documents = Object.fromEntries(legalFields.map((key) => [key, 'This is finalized policy text for a test campaign.']));
  it('rejects missing, short, draft or overlong policy texts', () => {
    expect(parseLegalDocuments(null)).toBeNull();
    expect(parseLegalDocuments({ ...documents, privacyEn: documents.privacyEn + ' [Complete me]' })).toBeNull();
    expect(parseLegalDocuments({ ...documents, privacyUr: 'short' })).toBeNull();
    expect(parseLegalDocuments({ ...documents, rulesEn: 'a'.repeat(4001) })).toBeNull();
  });
  it('returns only the four trimmed policy fields', () => {
    expect(parseLegalDocuments({ ...documents, privacyEn: ' ' + documents.privacyEn + ' ', extra: 'ignored' })).toEqual(documents);
  });
});
