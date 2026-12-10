import { MemberRole } from './role';

/** /schools/{schoolId} — se da de alta con scripts/schools.js */
export interface School {
  id: string;
  name: string;       // "Instituto Tecnológico Superior del Sur de Guanajuato"
  shortName: string;  // "ITSUR"
  active: boolean;
}

/**
 * /schoolDomains/{domain} — índice dominio de correo → escuela y rol.
 * El id del documento es el dominio en minúsculas, p. ej. "alumnos.itsur.edu.mx".
 */
export interface SchoolDomain {
  schoolId: string;
  role: MemberRole;
}
