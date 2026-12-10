/**
 * Validaciones puras de correo. La escuela y el rol de un correo ya no están
 * fijos en el código: se buscan en /schoolDomains (ver schoolService).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailFormat(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

/** Devuelve el dominio en minúsculas ("alumnos.itsur.edu.mx") o null si el correo no es válido. */
export function getEmailDomain(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!isValidEmailFormat(normalized)) return null;
  return normalized.slice(normalized.lastIndexOf('@') + 1);
}

export const INVALID_SCHOOL_EMAIL_MESSAGE =
  'Tu correo no pertenece a ninguna escuela registrada. Usa tu correo institucional.';
