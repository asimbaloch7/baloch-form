/** Independent of the HTTP and database SDKs so authorization can be unit-tested. */
export type VerifiedIdentity = { id: string; emailConfirmed: boolean };

export async function adminAccess(
  authorization: string | null,
  verifyIdentity: (token: string) => Promise<VerifiedIdentity | null>,
  isAllowlisted: (userId: string) => Promise<boolean>,
): Promise<200 | 401 | 403> {
  const token = authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return 401;
  const identity = await verifyIdentity(token);
  if (!identity?.id || !identity.emailConfirmed) return 401;
  // Never authorize using client metadata, an email string, or the presence of a session.
  return await isAllowlisted(identity.id) ? 200 : 403;
}
