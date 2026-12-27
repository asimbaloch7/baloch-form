import { describe, expect, it, vi } from 'vitest';
import { adminAccess } from '../supabase/functions/_shared/admin';

describe('server admin authorization', () => {
  const owner = { id: 'owner-uuid', emailConfirmed: true };
  const other = { id: 'ordinary-uuid', emailConfirmed: true };
  it('rejects anonymous and malformed authorization without querying the database', async () => {
    const verify = vi.fn(async () => owner);
    const lookup = vi.fn(async () => true);
    for (const header of [null, '', 'Bearer ', 'Basic token', 'Bearer multiple tokens']) {
      expect(await adminAccess(header, verify, lookup)).toBe(401);
    }
    expect(verify).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });
  it('rejects invalid or unconfirmed Auth identities', async () => {
    const lookup = vi.fn(async () => true);
    expect(await adminAccess('Bearer expired', async () => null, lookup)).toBe(401);
    expect(await adminAccess('Bearer unconfirmed', async () => ({ ...owner, emailConfirmed: false }), lookup)).toBe(401);
    expect(lookup).not.toHaveBeenCalled();
  });
  it('denies other authenticated users, accepts the allowlisted owner, and fails closed on lookup errors', async () => {
    const lookup = async (id: string) => id === owner.id;
    expect(await adminAccess('Bearer ordinary', async () => other, lookup)).toBe(403);
    expect(await adminAccess('Bearer owner', async () => owner, lookup)).toBe(200);
    await expect(adminAccess('Bearer owner', async () => owner, async () => { throw new Error('DB unavailable'); })).rejects.toThrow('DB unavailable');
  });
});
