export enum Role {
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
  /** Persona sin correo institucional: entra por invitación y aprobación del admin. */
  EXTERNAL = 'EXTERNAL',
  /** Administra una sola escuela (la de su `schoolId`). */
  SCHOOL_ADMIN = 'SCHOOL_ADMIN',
  /** Súper administrador de la plataforma: modera cualquier escuela. */
  ADMIN = 'ADMIN',
}

/** Roles que se obtienen al registrarse con un correo institucional. */
export type MemberRole = Role.STUDENT | Role.TEACHER;

export function isAdminRole(role?: Role | null): boolean {
  return role === Role.ADMIN || role === Role.SCHOOL_ADMIN;
}

/** Quién puede invitar externos: cualquier miembro activo que no sea externo. */
export function canInvite(role?: Role | null): boolean {
  return !!role && role !== Role.EXTERNAL;
}

export function isSuperAdmin(role?: Role | null): boolean {
  return role === Role.ADMIN;
}
