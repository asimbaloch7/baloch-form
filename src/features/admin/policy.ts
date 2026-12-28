import type { LegalDocuments } from '../../../supabase/functions/_shared/legal';

/** The generated documents use the existing verified-email and one-draw workflow.
 * The organizer selects the operational deadlines and confirms both translations.
 */
export const claimWindowOptions = [3, 7, 14, 30] as const;
export const deletionWindowOptions = [0, 7, 14, 30] as const;
export type ClaimWindow = typeof claimWindowOptions[number];
export type DeletionWindow = typeof deletionWindowOptions[number];
export interface PolicySettings {
  claimDays: ClaimWindow;
  deletionDays: DeletionWindow;
}
export const defaultPolicySettings: PolicySettings = { claimDays: 7, deletionDays: 0 };

export function generatePolicyDocuments({ claimDays, deletionDays }: PolicySettings): LegalDocuments {
  if (!claimWindowOptions.includes(claimDays) || !deletionWindowOptions.includes(deletionDays))
    throw new Error('Choose a valid claim and deletion window.');

  const urNumber = (days: number) => new Intl.NumberFormat('ur-PK').format(days);
  const deletionEn = deletionDays === 0 ? 'as soon as all three conditions are met' : `within ${deletionDays} calendar days after all three conditions are met`;
  const deletionUr = deletionDays === 0 ? 'تینوں شرائط پوری ہوتے ہی' : `تینوں شرائط پوری ہونے کے بعد ${urNumber(deletionDays)} دن کے اندر`;

  return {
    privacyEn: [
      'What we collect: Baloch Coder collects education level, institution type, age group, optional district, student survey answers and an email address. Do not include names, roll numbers, phone numbers or sensitive information in your answers. Participation is voluntary.',
      'How we use your data: Our authorized team uses the survey responses to understand student problems and select a project idea. Email addresses are used for verification and prize contact, not marketing. Contact data is stored separately from research exports. Public participation statistics contain aggregate counts, not individual responses or contact details.',
      'Students under 18: A parent or guardian must review these rules and grant permission before participation. The student must use their guardian’s email with permission. The survey records the student’s declaration of permission and verifies the email address; it does not independently verify the person’s relationship to the student.',
      `Data retention and deletion: After the campaign closes, our team finalizes its project idea, and prize administration (including any claim deadline) is resolved, we will delete individual survey responses and contact information, including identifiable research exports under our control, ${deletionEn}. Only aggregate, non-identifying research summaries may be retained. Copies held in service backups or provider logs may remain until their applicable retention periods expire.`,
      'Contact: For privacy questions or deletion requests, contact Baloch Coder at https://balochcoder.com/contact.',
    ].join('\n\n'),
    privacyUr: [
      'ہم کیا جمع کرتے ہیں: بلوچ کوڈر تعلیمی سطح، ادارے کی قسم، عمر کا گروپ، اختیاری ضلع، طلبہ کے سروے کے جوابات اور ای میل ایڈریس جمع کرتا ہے۔ اپنے جوابات میں نام، رول نمبر، فون نمبر یا حساس معلومات شامل نہ کریں۔ شرکت رضاکارانہ ہے۔',
      'ڈیٹا کا استعمال: ہماری مجاز ٹیم طلبہ کے مسائل سمجھنے اور کسی منصوبے کا آئیڈیا منتخب کرنے کے لیے سروے کے جوابات استعمال کرتی ہے۔ ای میل صرف تصدیق اور انعام سے متعلق رابطے کے لیے استعمال ہوتی ہے، تشہیر کے لیے نہیں۔ رابطے کی معلومات تحقیقی برآمدات سے الگ رکھی جاتی ہیں۔ عوامی اعداد و شمار میں صرف مجموعی تعداد ظاہر ہوتی ہے، انفرادی جوابات یا رابطے کی معلومات نہیں۔',
      '18 سال سے کم عمر طلبہ: شرکت سے پہلے والدین یا سرپرست ان اصولوں کا جائزہ لیں اور اجازت دیں۔ طالب علم سرپرست کی اجازت سے ان کی ای میل استعمال کرے۔ سروے طالب علم کے اقرار اور ای میل کی تصدیق کو ریکارڈ کرتا ہے؛ یہ سرپرست کے رشتے کی آزادانہ تصدیق نہیں کرتا۔',
      `ڈیٹا محفوظ رکھنے اور حذف کرنے کی پالیسی: مہم کے اختتام، ہماری ٹیم کی جانب سے منصوبے کے آئیڈیا کو حتمی شکل دینے، اور انعام سے متعلق تمام امور (بشمول انعام وصول کرنے کی آخری مدت) مکمل ہونے کے بعد ہم انفرادی سروے کے جوابات، رابطے کی معلومات اور اپنے اختیار میں موجود قابلِ شناخت تحقیقی برآمدات ${deletionUr} حذف کر دیں گے۔ صرف مجموعی، ناقابلِ شناخت تحقیقی خلاصے محفوظ رکھے جا سکتے ہیں۔ سروس بیک اپ یا فراہم کنندگان کے لاگز میں موجود نقول ان کی متعلقہ مدت ختم ہونے تک رہ سکتی ہیں۔`,
      'رابطہ: رازداری یا ڈیٹا حذف کرنے کی درخواست کے لیے بلوچ کوڈر سے رابطہ کریں: https://balochcoder.com/contact۔',
    ].join('\n\n'),
    rulesEn: [
      'Eligibility: Matric, intermediate and university students may participate without any purchase or payment. Students under 18 must obtain parent or guardian permission and use their guardian’s email with permission. One eligible verified email per campaign is permitted, regardless of education level or survey answer.',
      'Entries: Submit honest answers and verify your email before the campaign closes. Every eligible verified submission automatically enters the lucky draw. No extra registration is required. All eligible verified entries have an equal chance.',
      'Draw: After campaign closure, the organizer runs one recorded random draw at or after the scheduled draw time. One winner is selected from eligible entries and receives the advertised prize. Dates and prize amount appear on the campaign home page.',
      `Claiming the prize: Baloch Coder will contact the winner using the verified email. The winner (or their parent or guardian if under 18) must respond within ${claimDays} calendar days of the prize notification being sent. If the winner does not claim the prize within that period, the prize remains unclaimed; there is no second draw. Never pay anyone to enter or claim the prize.`,
    ].join('\n\n'),
    rulesUr: [
      'اہلیت: میٹرک، انٹرمیڈیٹ اور یونیورسٹی کے طلبہ بغیر کسی خریداری یا ادائیگی کے حصہ لے سکتے ہیں۔ 18 سال سے کم عمر طلبہ والدین یا سرپرست کی اجازت حاصل کریں اور ان کی اجازت سے ان کی ای میل استعمال کریں۔ فی مہم ایک اہل تصدیق شدہ ای میل سے شرکت ممکن ہے، تعلیمی سطح یا سروے کے جواب سے قطع نظر۔',
      'شرکت: مہم کے اختتام سے پہلے ایمانداری سے جوابات جمع کریں اور ای میل کی تصدیق کریں۔ ہر اہل اور تصدیق شدہ جواب خود بخود قرعہ اندازی میں شامل ہوگا۔ علیحدہ رجسٹریشن ضروری نہیں۔ تمام اہل تصدیق شدہ شرکاء کے مواقع برابر ہیں۔',
      'قرعہ اندازی: مہم کے اختتام کے بعد منتظم مقررہ وقت پر یا اس کے بعد ایک ریکارڈ شدہ بے ترتیب قرعہ اندازی کرے گا۔ اہل شرکاء میں سے ایک فاتح کو اعلان کردہ انعام ملے گا۔ مہم کی تاریخیں اور انعام کی رقم ہوم پیج پر موجود ہیں۔',
      `انعام وصول کرنا: بلوچ کوڈر تصدیق شدہ ای میل کے ذریعے فاتح سے رابطہ کرے گا۔ فاتح، یا 18 سال سے کم عمر ہونے کی صورت میں والدین یا سرپرست، انعام کی اطلاع بھیجنے کے بعد ${urNumber(claimDays)} دن کے اندر جواب دیں۔ اس مدت میں انعام وصول کرنے کی درخواست نہ آنے پر انعام غیر وصول شدہ رہے گا؛ دوبارہ قرعہ اندازی نہیں ہوگی۔ شرکت یا انعام وصول کرنے کے لیے کبھی ادائیگی نہ کریں۔`,
    ].join('\n\n'),
  };
}
