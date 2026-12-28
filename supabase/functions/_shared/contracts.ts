import type { LegalDocuments } from './legal.ts';
import type { SurveyAnswers } from './survey.ts';

export const problemCategories = ['Learning', 'Study organization', 'Academic information', 'Administration', 'Communication', 'Transport', 'Fees and financial access', 'Campus resources', 'Other'] as const;

export type CampaignStatus = 'draft' | 'scheduled' | 'active' | 'closed' | 'completed';
export interface Campaign {
  id: string;
  title: string;
  status: CampaignStatus;
  opensAt: string;
  closesAt: string;
  drawAt: string;
  reward: number;
  termsVersion: string;
  count: number;
  legal: LegalDocuments | null;
}
export type ResearchAnswers = Omit<SurveyAnswers, 'email' | 'acceptedRules'>;
export interface ResponseRow {
  id: string;
  answers: ResearchAnswers;
  createdAt: string;
  verifiedAt: string | null;
  category: string | null;
}
export interface DrawResult {
  id: string;
  entryId: string;
  email: string;
  eligibleCount: number;
  drawnAt: string;
  awardedAt: string | null;
  snapshotHash: string;
}
export interface AdminOverview {
  campaign: Campaign;
  responses: ResponseRow[];
  rulesReviewed: boolean;
  missingServices: string[];
  localOnly: boolean;
  pendingCount: number;
  todayCount: number;
  draw: DrawResult | null;
}
export interface CampaignSettings {
  opensAt: string;
  closesAt: string;
  drawAt: string;
}

export type ApiRequest =
  | { action: 'campaign' }
  | { action: 'submit'; answers: SurveyAnswers; turnstileToken: string; termsVersion: string }
  | { action: 'verify'; token: string }
  | { action: 'resend'; email: string; turnstileToken: string }
  | { action: 'admin.session' }
  | { action: 'admin.overview' }
  | { action: 'admin.configure'; settings: CampaignSettings }
  | { action: 'admin.reviewRules'; documents: LegalDocuments; confirmed: true }
  | { action: 'admin.open' }
  | { action: 'admin.close' }
  | { action: 'admin.draw' }
  | { action: 'admin.award' }
  | { action: 'admin.tag'; id: string; category: string };

