export enum Role {
  STUDENT = 'STUDENT',
  TEACHER = 'TEACHER',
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

export function isSuperAdmin(role?: Role | null): boolean {
  return role === Role.ADMIN;
}
