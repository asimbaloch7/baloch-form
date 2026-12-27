export const pkr = (amount: number) => `Rs. ${amount.toLocaleString('en-PK')}`;
export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Karachi' }).format(new Date(value));
/** Convert a local campaign scheduling input in Pakistan time to an ISO instant. */
export function fromPakistanTime(value: string): string {
  return new Date(`${value}:00+05:00`).toISOString();
}
export function toPakistanTime(value: string): string {
  return new Date(new Date(value).getTime() + 5 * 3600000).toISOString().slice(0, 16);
}
export function csvCell(value: unknown): string {
  let text = String(value ?? '');
  // Prevent spreadsheet formula injection from student-provided text.
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}
