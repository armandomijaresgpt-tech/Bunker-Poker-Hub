import { UserProfile, UserRole } from '../types/poker';

export const DEFAULT_FRIENDLY_POINTS = 20000;
export const CLUB_PRIVADO_MONTHLY_FEE_POINTS = 5000;
export const CLUB_PRIVADO_MONTHLY_FEE_USD = 19.99;

export const SEEDED_HASH_AMIJARES =
  'c4932f500de284b0dc1dcda32d52f77ac65a447225fc18f2e0dffbc89aedd918';
export const SEEDED_HASH_BUNKERHUB =
  '0c85c94ccc76b5e81b8620ad871543cd7b1fbc7a92bceb837e44866c9accaaa2';
export const SEEDED_HASH_DEMO_PLAYER =
  'a2fb18052d9ab8d45c3275995a9005567d594ab1eeda20e72afe6b45f3ffa5c3';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  club_privado: 'Club Privado',
  usuario_comun: 'Usuario Común',
};

export async function hashPasswordSha256(password: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(`bunker-poker-salt:${password}`);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fallback if WebCrypto unavailable
  }
  let hash = 2166136261;
  for (let i = 0; i < password.length; i++) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a:${(hash >>> 0).toString(16)}`;
}

export function isClubFeeExemptUser(user: Pick<UserProfile, 'id' | 'username' | 'role' | 'clubFeeExempt'> | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.clubFeeExempt === true) return true;
  if (user.id === 'user-bunker-club') return true;
  return user.username.trim().toLowerCase() === 'bunker club';
}

export function hasActiveClubPrivilege(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'club_privado') return false;
  if (isClubFeeExemptUser(user)) return true;
  if (user.clubSubscriptionStatus !== 'active') return false;
  if (user.clubSubscriptionPaidUntil) {
    const exp = new Date(user.clubSubscriptionPaidUntil).getTime();
    if (!Number.isNaN(exp) && exp <= Date.now()) {
      return false;
    }
  }
  return true;
}

export function canCreateTournamentsOrLeagues(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'club_privado') return hasActiveClubPrivilege(user);
  return false;
}

export function canBroadcastLiveStream(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'club_privado') return hasActiveClubPrivilege(user);
  return false;
}

export function canCreatePrivateClub(user: UserProfile | null): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'club_privado') return hasActiveClubPrivilege(user);
  return false;
}
