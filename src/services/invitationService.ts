/**
 * invitationService.ts — Invitaciones de un solo uso para personas externas.
 * /invitations/{code}: las crea un miembro (no externo) de su escuela; las
 * reglas limitan la vigencia a INVITATION_VALID_DAYS.
 */
import {
    collection, deleteDoc, doc, getDoc, onSnapshot, query, setDoc, serverTimestamp, Timestamp, where,
} from 'firebase/firestore';
import { getRandomBytes } from 'expo-crypto';
import { db } from '@/config/firebase';
import { Invitation } from '@/types/invitation';
import { User } from '@/types/user';
import { INVITATION_VALID_DAYS } from '@/constants/externals';
import { addDays, generateInvitationCode } from '@/utils/access';
import { logger } from '@/utils/logger';

const COL = 'invitations';

function toISO(v: unknown): string {
    if (v instanceof Timestamp) return v.toDate().toISOString();
    if (typeof v === 'string') return v;
    return new Date().toISOString();
}

function mapInvitation(id: string, data: Record<string, unknown>): Invitation {
    return {
        ...(data as unknown as Invitation),
        code: id,
        createdAt: toISO(data.createdAt),
        expiresAt: toISO(data.expiresAt),
        usedAt: data.usedAt ? toISO(data.usedAt) : undefined,
    };
}

export async function createInvitation(inviter: User): Promise<{ code?: string; error?: string }> {
    try {
        const code = generateInvitationCode(getRandomBytes);
        await setDoc(doc(db, COL, code), {
            code,
            schoolId: inviter.schoolId,
            invitedBy: inviter.id,
            invitedByName: inviter.displayName,
            createdAt: serverTimestamp(),
            // 1 minuto de margen para no rebasar el límite de las reglas por desfase de reloj
            expiresAt: Timestamp.fromDate(addDays(new Date(), INVITATION_VALID_DAYS - 1 / 1440)),
            usedBy: null,
        });
        return { code };
    } catch (err) {
        logger.error('createInvitation error');
        return { error: 'No se pudo crear la invitación' };
    }
}

export function subscribeToMyInvitations(
    userId: string,
    callback: (invitations: Invitation[]) => void,
): () => void {
    const q = query(collection(db, COL), where('invitedBy', '==', userId));
    return onSnapshot(q, (snap) => {
        const list = snap.docs
            .map((d) => mapInvitation(d.id, d.data()))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callback(list);
    }, () => {
        logger.error('subscribeToMyInvitations error');
        callback([]);
    });
}

/** Cancela una invitación que no se ha usado. */
export async function revokeInvitation(code: string): Promise<{ success: boolean; error?: string }> {
    try {
        await deleteDoc(doc(db, COL, code));
        return { success: true };
    } catch {
        return { success: false, error: 'No se pudo cancelar la invitación' };
    }
}

export async function getInvitation(code: string): Promise<Invitation | null> {
    const snap = await getDoc(doc(db, COL, code));
    return snap.exists() ? mapInvitation(snap.id, snap.data()) : null;
}
