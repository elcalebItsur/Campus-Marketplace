import { User } from '@/types/user';
import { Role } from '@/types/role';
import { EXTERNAL_MAX_REPORTS, INVITATION_ALPHABET, INVITATION_CODE_LENGTH } from '@/constants/externals';

/**
 * Estado de acceso de un usuario. Replica lo que deciden las reglas de Firestore
 * (isMember) para que la app muestre la pantalla correcta en vez de fallar.
 */
export type AccessState = 'active' | 'pending' | 'rejected' | 'suspended' | 'reported' | 'expired';

export function getAccessState(user: User, now: Date = new Date()): AccessState {
  const status = user.status ?? 'active';
  if (status !== 'active') return status;

  if (user.role === Role.EXTERNAL) {
    if ((user.reportCount ?? 0) >= EXTERNAL_MAX_REPORTS) return 'reported';
    if (!user.expiresAt || new Date(user.expiresAt).getTime() <= now.getTime()) return 'expired';
  }
  return 'active';
}

/** Días que le quedan a un externo (redondeado hacia arriba). null si no aplica. */
export function daysUntil(iso: string | undefined, now: Date = new Date()): number | null {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

/** Normaliza lo que el usuario escribe: mayúsculas, sin espacios ni guiones. */
export function normalizeInvitationCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export function isValidInvitationCode(code: string): boolean {
  if (code.length !== INVITATION_CODE_LENGTH) return false;
  return [...code].every((c) => INVITATION_ALPHABET.includes(c));
}

/** Genera un código aleatorio. `randomBytes` se inyecta para poder probarlo. */
export function generateInvitationCode(randomBytes: (n: number) => Uint8Array): string {
  const bytes = randomBytes(INVITATION_CODE_LENGTH);
  return [...bytes].map((b) => INVITATION_ALPHABET[b % INVITATION_ALPHABET.length]).join('');
}

/** "ABCDE12345" → "ABCDE-12345" para mostrarlo. */
export function formatInvitationCode(code: string): string {
  return code.length === INVITATION_CODE_LENGTH ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}
