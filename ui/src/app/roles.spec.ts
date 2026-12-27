import { hasAnyRole, rolesFromAccessToken } from './roles';

function token(payload: object): string {
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `eyJhbGciOiJSUzI1NiJ9.${b64}.firma`;
}

describe('rolesFromAccessToken', () => {
  it('reads known roles from the claim with the backend rules', () => {
    const t = token({ permissions: ['hogar ', 'ROLE_HOGAR', 'read:items', 'ADMIN'] });
    expect(rolesFromAccessToken(t, 'permissions')).toEqual(['HOGAR', 'ADMIN']);
  });

  it('accepts a single string and non-ASCII payloads', () => {
    expect(
      rolesFromAccessToken(token({ permissions: 'HOGAR', name: 'Begoña' }), 'permissions'),
    ).toEqual(['HOGAR']);
  });

  it('returns no roles for missing claims or malformed tokens', () => {
    expect(rolesFromAccessToken(token({ other: ['HOGAR'] }), 'permissions')).toEqual([]);
    expect(rolesFromAccessToken('no-es-un-jwt', 'permissions')).toEqual([]);
    expect(rolesFromAccessToken('a.%%%.c', 'permissions')).toEqual([]);
  });
});

describe('hasAnyRole', () => {
  it('needs one of the allowed roles, unless the module is open to any account', () => {
    expect(hasAnyRole(['HOGAR'], ['HOGAR'])).toBe(true);
    expect(hasAnyRole(['ADMIN'], ['HOGAR'])).toBe(false);
    expect(hasAnyRole([], ['*'])).toBe(true);
  });
});
