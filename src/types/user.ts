import { Role } from './role';

export type UserStatus = 'active' | 'pending' | 'rejected' | 'suspended';

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  schoolId: string;
  /** Ausente = 'active'. Cualquier otro valor bloquea el acceso (lo aplican las reglas). */
  status?: UserStatus;
  // ── Solo externos ──
  /** ISO. Fin de la vigencia; al pasar, el acceso se bloquea hasta que un admin renueve. */
  expiresAt?: string;
  /** Personas distintas que lo han reportado. Al llegar a EXTERNAL_MAX_REPORTS se bloquea. */
  reportCount?: number;
  invitedBy?: string;
  invitedByName?: string;
  invitationCode?: string;
  approvedBy?: string;
  approvedAt?: string;
  photoURL?: string;
  phoneNumber?: string;
  bio?: string;
  major?: string;
  createdAt: string; // ISO
}
