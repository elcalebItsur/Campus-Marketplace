/** /invitations/{code} — un miembro invita a una persona externa (un solo uso). */
export interface Invitation {
  code: string;
  schoolId: string;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;  // ISO
  expiresAt: string;  // ISO
  usedBy: string | null;
  usedByName?: string;
  usedAt?: string;    // ISO
}

/**
 * /verifications/{uid} — identificación de un externo pendiente.
 * Solo la ven el propio externo y los admins de su escuela; se borra al aprobar o rechazar.
 */
export interface Verification {
  userId: string;
  schoolId: string;
  idImage: string;    // data URI JPEG comprimido
  submittedAt: string;
}
