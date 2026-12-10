/**
 * Políticas para personas externas. Los valores marcados se repiten en
 * firestore.rules: si cambias uno aquí, cámbialo allá también.
 */

/** Reportes de personas distintas que bloquean automáticamente a un externo. (También en firestore.rules) */
export const EXTERNAL_MAX_REPORTS = 3;

/** Vigencia de una invitación sin usar. (También en firestore.rules) */
export const INVITATION_VALID_DAYS = 7;

/** Opciones de vigencia que el admin elige al aprobar o renovar a un externo. */
export const EXTERNAL_VALIDITY_OPTIONS = [
  { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' },
  { days: 365, label: '1 año' },
] as const;

export const DEFAULT_EXTERNAL_VALIDITY_DAYS = 180;

/** Caracteres sin ambigüedad (sin 0/O, 1/I/L) para códigos que se dictan o copian a mano. */
export const INVITATION_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITATION_CODE_LENGTH = 10;
