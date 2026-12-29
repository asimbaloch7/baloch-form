import { describe, expect, it } from 'vitest';
import { claimWindowOptions, defaultPolicySettings, deletionWindowOptions, generatePolicyDocuments } from '../src/features/admin/policy';
import { legalFields, parseLegalDocuments } from '../supabase/functions/_shared/legal';

describe('structured campaign policies', () => {
  it('generates approved-review-ready bilingual documents for every allowed combination', () => {
    for (const claimDays of claimWindowOptions) for (const deletionDays of deletionWindowOptions) {
      const documents = generatePolicyDocuments({ claimDays, deletionDays });
      expect(parseLegalDocuments(documents)).toEqual(documents);
      for (const field of legalFields) {
        expect(documents[field]).not.toMatch(/\[|\]/);
      }
      expect(documents.rulesEn).toContain(`${claimDays} calendar days`);
      expect(documents.privacyEn).toContain('our team finalizes its project idea');
      expect(documents.privacyEn).toContain('delete individual survey responses and contact information');
      expect(documents.rulesUr).toContain('دوبارہ قرعہ اندازی نہیں ہوگی');
      expect(documents.privacyUr).toContain('منصوبے کے آئیڈیا کو حتمی شکل دینے');
      if (deletionDays > 0) expect(documents.privacyEn).toContain(`within ${deletionDays} calendar days`);
      else expect(documents.privacyEn).toContain('as soon as all three conditions are met');
    }
  });
  it('uses the explicit default and describes the actual guardian and direct-submission behavior', () => {
    const documents = generatePolicyDocuments(defaultPolicySettings);
    expect(documents.rulesEn).toContain('7 calendar days');
    expect(documents.rulesEn).toContain('one recorded random draw');
    expect(documents.privacyEn).toContain('does not independently verify');
    expect(documents.privacyEn).toContain('prize administration');
    expect(documents.privacyEn).toContain('email ownership is not verified');
    expect(documents.rulesEn).toContain('No extra registration or email confirmation is required');
  });
});
