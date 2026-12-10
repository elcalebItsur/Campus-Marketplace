/**
 * schoolService.ts — Escuelas y dominios de correo.
 *
 * /schools/{schoolId}        nombre de la escuela (lectura para miembros)
 * /schoolDomains/{domain}    dominio → { schoolId, role } (lectura pública por id,
 *                            para validar el correo antes de crear la cuenta)
 *
 * Ambas colecciones se administran con scripts/schools.js, nunca desde la app.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/config/firebase';
import { School, SchoolDomain } from '@/types/school';
import { getEmailDomain } from '@/utils/validators';
import { logger } from '@/utils/logger';

/** Busca la escuela y el rol que corresponden a un correo. null si no hay escuela registrada. */
export async function lookupSchoolForEmail(email: string): Promise<SchoolDomain | null> {
    const domain = getEmailDomain(email);
    if (!domain) return null;
    try {
        const snap = await getDoc(doc(db, 'schoolDomains', domain));
        if (!snap.exists()) return null;
        return snap.data() as SchoolDomain;
    } catch (err) {
        logger.error('lookupSchoolForEmail error');
        return null;
    }
}

export async function getSchool(schoolId: string): Promise<School | null> {
    try {
        const snap = await getDoc(doc(db, 'schools', schoolId));
        if (!snap.exists()) return null;
        return { id: snap.id, ...snap.data() } as School;
    } catch (err) {
        logger.error('getSchool error');
        return null;
    }
}
