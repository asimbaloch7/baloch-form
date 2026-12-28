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

/** Draft prompts, not finalized policies. The organizer must replace every bracketed prompt. */
export const draftLegalDocuments: LegalDocuments = {
  privacyEn: 'Baloch Coder collects education level, institution type, age group, optional district and survey answers for student research. Your email is used for verification and contacting the winner, not marketing. Contact details are kept separately from research exports and public statistics. Do not include names, roll numbers, phone numbers or other sensitive details in answers. Participation is voluntary.\n\nStudents under 18 require guardian permission and use their guardian’s email with permission. [Describe how guardian permission will be obtained and checked.]\n\n[Specify the contact-data and research-data retention periods and deletion process.] Contact Baloch Coder for privacy or deletion requests: https://balochcoder.com/contact.',
  privacyUr: 'بلوچ کوڈر طلبہ کی تحقیق کے لیے تعلیمی سطح، ادارے کی قسم، عمر کا گروپ، اختیاری ضلع اور سروے کے جوابات جمع کرتا ہے۔ ای میل تصدیق اور فاتح سے رابطے کے لیے ہے، تشہیر کے لیے نہیں۔ رابطے کی معلومات تحقیقی برآمدات اور عوامی اعداد و شمار سے الگ رکھی جاتی ہیں۔ جوابات میں نام، رول نمبر، فون نمبر یا حساس معلومات شامل نہ کریں۔ شرکت رضاکارانہ ہے۔\n\n18 سال سے کم طلبہ سرپرست کی اجازت سے ان کی ای میل استعمال کریں۔ [سرپرست کی اجازت حاصل کرنے اور جانچنے کا طریقہ درج کریں۔]\n\n[رابطے اور تحقیق کے ڈیٹا کی مدت اور حذف کرنے کا طریقہ درج کریں۔] رازداری یا ڈیٹا حذف کرنے کے لیے رابطہ کریں: https://balochcoder.com/contact۔',
  rulesEn: 'No purchase or payment is required. Matric, intermediate and university students may enter, subject to [final eligibility and guardian-permission requirements]. One eligible verified email per campaign may enter. Submit and verify before closing. All eligible entries have an equal chance regardless of their answers. One recorded random draw takes place after closing at the scheduled draw time. One winner receives the advertised prize. The organizer contacts the winner using their verified email. Never pay anyone to claim the prize.\n\n[Specify the claim deadline and what happens if the winner cannot claim; this version does not support redraws.] Campaign dates and prize amount are on the home page.',
  rulesUr: 'خریداری یا ادائیگی ضروری نہیں۔ میٹرک، انٹرمیڈیٹ اور یونیورسٹی کے طلبہ [حتمی اہلیت اور سرپرست کی اجازت کے تقاضے] کے مطابق حصہ لے سکتے ہیں۔ فی مہم ایک اہل تصدیق شدہ ای میل سے شرکت ممکن ہے۔ اختتام سے پہلے جواب جمع اور تصدیق کریں۔ تمام اہل شرکاء کے امکانات برابر ہیں۔ اختتام کے بعد مقررہ وقت پر ایک ریکارڈ شدہ بے ترتیب قرعہ اندازی ہوگی۔ ایک فاتح کو اعلان کردہ انعام ملے گا۔ منتظم تصدیق شدہ ای میل سے فاتح سے رابطہ کرے گا۔ انعام وصول کرنے کے لیے ادائیگی نہ کریں۔\n\n[انعام وصول کرنے کی آخری تاریخ اور فاتح کے انعام وصول نہ کرنے کی صورت میں طریقہ درج کریں؛ اس ورژن میں دوبارہ قرعہ اندازی نہیں ہے۔] مہم کی تاریخیں اور انعام کی رقم ہوم پیج پر ہیں۔',
};
