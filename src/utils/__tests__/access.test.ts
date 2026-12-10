import {
  getAccessState, daysUntil, addDays,
  normalizeInvitationCode, isValidInvitationCode, generateInvitationCode, formatInvitationCode,
} from '../access';
import { Role } from '../../types/role';
import { User } from '../../types/user';
import { EXTERNAL_MAX_REPORTS } from '../../constants/externals';

const NOW = new Date('2026-06-01T12:00:00Z');

function user(extra: Partial<User> = {}): User {
  return {
    id: 'u1', displayName: 'U', email: 'u@x.com', role: Role.STUDENT,
    schoolId: 'itsur', createdAt: NOW.toISOString(), ...extra,
  };
}

describe('getAccessState', () => {
  it('miembros sin status están activos', () => {
    expect(getAccessState(user(), NOW)).toBe('active');
  });

  it('respeta pending / rejected / suspended', () => {
    expect(getAccessState(user({ status: 'pending' }), NOW)).toBe('pending');
    expect(getAccessState(user({ status: 'rejected' }), NOW)).toBe('rejected');
    expect(getAccessState(user({ status: 'suspended' }), NOW)).toBe('suspended');
  });

  it('externo vigente está activo', () => {
    const ext = user({ role: Role.EXTERNAL, status: 'active', expiresAt: addDays(NOW, 10).toISOString() });
    expect(getAccessState(ext, NOW)).toBe('active');
  });

  it('externo vencido o sin vigencia', () => {
    expect(getAccessState(user({ role: Role.EXTERNAL, status: 'active', expiresAt: addDays(NOW, -1).toISOString() }), NOW)).toBe('expired');
    expect(getAccessState(user({ role: Role.EXTERNAL, status: 'active' }), NOW)).toBe('expired');
  });

  it('externo con demasiados reportes queda bloqueado', () => {
    const ext = user({ role: Role.EXTERNAL, status: 'active', expiresAt: addDays(NOW, 10).toISOString(), reportCount: EXTERNAL_MAX_REPORTS });
    expect(getAccessState(ext, NOW)).toBe('reported');
  });

  it('los reportes no bloquean a miembros (los modera el admin)', () => {
    expect(getAccessState(user({ reportCount: 10 }), NOW)).toBe('active');
  });
});

describe('daysUntil', () => {
  it('cuenta días restantes', () => {
    expect(daysUntil(addDays(NOW, 3).toISOString(), NOW)).toBe(3);
    expect(daysUntil(undefined, NOW)).toBeNull();
  });
});

describe('códigos de invitación', () => {
  it('genera códigos válidos', () => {
    const code = generateInvitationCode((n) => Uint8Array.from({ length: n }, (_, i) => i * 37));
    expect(isValidInvitationCode(code)).toBe(true);
  });

  it('normaliza lo que escribe el usuario', () => {
    expect(normalizeInvitationCode(' abcde-fghjk ')).toBe('ABCDEFGHJK');
  });

  it('rechaza códigos con caracteres ambiguos o de otro largo', () => {
    expect(isValidInvitationCode('ABCDE0GHJK')).toBe(false); // 0
    expect(isValidInvitationCode('ABC')).toBe(false);
  });

  it('formatea con guion', () => {
    expect(formatInvitationCode('ABCDEFGHJK')).toBe('ABCDE-FGHJK');
  });
});
