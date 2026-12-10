import { Role } from './role';

export interface User {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  schoolId: string;
  /** Ausente = 'active'. 'suspended' bloquea el acceso (lo aplican las reglas). */
  status?: 'active' | 'suspended';
  photoURL?: string;
  phoneNumber?: string;
  bio?: string;
  major?: string;
  createdAt: string; // ISO
}
