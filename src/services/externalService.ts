/**
 * externalService.ts — Registro y moderación de personas externas.
 *
 * Flujo:
 *  1. Un miembro crea una invitación (invitationService).
 *  2. El externo se registra con el código y una foto de su identificación:
 *     en un solo batch se crean /users/{uid} (role EXTERNAL, status 'pending'),
 *     /verifications/{uid} y se marca la invitación como usada.
 *  3. Un admin de su escuela aprueba (status 'active' + expiresAt) o rechaza.
 *     En ambos casos se borra la identificación.
 *  4. Al vencer expiresAt o acumular EXTERNAL_MAX_REPORTS reportes, las reglas
 *     le quitan el acceso hasta que un admin renueve o restablezca.
 */
import {
    createUserWithEmailAndPassword, deleteUser, updateProfile,
} from 'firebase/auth';
import {
    collection, doc, getDoc, onSnapshot, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { auth, db } from '@/config/firebase';
import { User, UserStatus } from '@/types/user';
import { Role } from '@/types/role';
import { Verification } from '@/types/invitation';
import { addDays, isValidInvitationCode, normalizeInvitationCode } from '@/utils/access';
import { uploadImage } from './storageService';
import { getInvitation } from './invitationService';
import { createNotification } from './notificationService';
import { mapUserDoc } from './userMapper';
import { logger } from '@/utils/logger';

export interface RegisterExternalParams {
    code: string;
    displayName: string;
    email: string;
    password: string;
    phoneNumber: string;
    idImageUri: string;
}

export async function registerExternal(params: RegisterExternalParams): Promise<{ error?: string }> {
    const code = normalizeInvitationCode(params.code);
    if (!isValidInvitationCode(code)) return { error: 'El código de invitación no es válido' };

    const idImage = await uploadImage(params.idImageUri);
    if (!idImage) return { error: 'No se pudo procesar la foto de tu identificación' };

    let createdUid: string | null = null;
    try {
        const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
        createdUid = cred.user.uid;
        await updateProfile(cred.user, { displayName: params.displayName });

        const invitation = await getInvitation(code);
        if (!invitation) throw new InvitationError('No existe una invitación con ese código');
        if (invitation.usedBy) throw new InvitationError('Esa invitación ya fue usada');
        if (new Date(invitation.expiresAt).getTime() <= Date.now()) throw new InvitationError('Esa invitación ya venció. Pide una nueva.');

        const uid = cred.user.uid;
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid), {
            id: uid,
            displayName: params.displayName,
            email: params.email.trim(),
            phoneNumber: params.phoneNumber.trim(),
            role: Role.EXTERNAL,
            status: 'pending',
            schoolId: invitation.schoolId,
            invitedBy: invitation.invitedBy,
            invitedByName: invitation.invitedByName,
            invitationCode: code,
            createdAt: new Date().toISOString(),
        });
        batch.update(doc(db, 'invitations', code), {
            usedBy: uid,
            usedByName: params.displayName,
            usedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'verifications', uid), {
            userId: uid,
            schoolId: invitation.schoolId,
            idImage,
            submittedAt: new Date().toISOString(),
        });
        await batch.commit();
        return {};
    } catch (e: any) {
        // Si la cuenta de Auth se creó pero el registro falló, se borra para poder reintentar
        if (createdUid && auth.currentUser?.uid === createdUid) {
            await deleteUser(auth.currentUser).catch(() => auth.signOut());
        }
        if (e instanceof InvitationError) return { error: e.message };
        if (e?.code === 'auth/email-already-in-use') return { error: 'Ese correo ya tiene una cuenta. Inicia sesión.' };
        if (e?.code === 'auth/weak-password') return { error: 'La contraseña debe tener al menos 6 caracteres' };
        if (e?.code === 'auth/invalid-email') return { error: 'Correo inválido' };
        logger.error('registerExternal error:', e?.code || 'unknown');
        return { error: 'No se pudo completar el registro' };
    }
}

class InvitationError extends Error {}

// ─── Admin ────────────────────────────────────────────────────────────────────

/** Todos los externos de una escuela (el cliente los separa por estado). */
export function subscribeToExternals(schoolId: string, callback: (users: User[]) => void): () => void {
    const q = query(
        collection(db, 'users'),
        where('schoolId', '==', schoolId),
        where('role', '==', Role.EXTERNAL),
    );
    return onSnapshot(q, (snap) => {
        callback(snap.docs.map((d) => mapUserDoc(d.id, d.data())));
    }, () => {
        logger.error('subscribeToExternals error');
        callback([]);
    });
}

export async function getVerification(userId: string): Promise<Verification | null> {
    try {
        const snap = await getDoc(doc(db, 'verifications', userId));
        return snap.exists() ? (snap.data() as Verification) : null;
    } catch {
        logger.error('getVerification error');
        return null;
    }
}

export async function approveExternal(
    external: User, validityDays: number, admin: User,
): Promise<{ success: boolean; error?: string }> {
    try {
        const expiresAt = addDays(new Date(), validityDays);
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', external.id), {
            status: 'active',
            expiresAt: Timestamp.fromDate(expiresAt),
            approvedBy: admin.id,
            approvedAt: serverTimestamp(),
        });
        batch.delete(doc(db, 'verifications', external.id));
        await batch.commit();

        createNotification({
            userId: external.id,
            type: 'general',
            title: '¡Tu cuenta fue aprobada!',
            body: `Ya puedes usar el marketplace hasta el ${expiresAt.toLocaleDateString('es-MX')}.`,
        });
        return { success: true };
    } catch {
        logger.error('approveExternal error');
        return { success: false, error: 'No se pudo aprobar la cuenta' };
    }
}

export async function rejectExternal(external: User): Promise<{ success: boolean; error?: string }> {
    try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', external.id), { status: 'rejected' });
        batch.delete(doc(db, 'verifications', external.id));
        await batch.commit();
        return { success: true };
    } catch {
        logger.error('rejectExternal error');
        return { success: false, error: 'No se pudo rechazar la solicitud' };
    }
}

/** Extiende la vigencia desde hoy y reactiva la cuenta. */
export async function renewExternal(external: User, validityDays: number): Promise<{ success: boolean; error?: string }> {
    try {
        const expiresAt = addDays(new Date(), validityDays);
        await updateDoc(doc(db, 'users', external.id), {
            status: 'active',
            expiresAt: Timestamp.fromDate(expiresAt),
        });
        createNotification({
            userId: external.id,
            type: 'general',
            title: 'Tu acceso fue renovado',
            body: `Tu cuenta está vigente hasta el ${expiresAt.toLocaleDateString('es-MX')}.`,
        });
        return { success: true };
    } catch {
        logger.error('renewExternal error');
        return { success: false, error: 'No se pudo renovar la cuenta' };
    }
}

/** Suspender / reactivar a cualquier usuario de la escuela. */
export async function setUserStatus(userId: string, status: Extract<UserStatus, 'active' | 'suspended'>): Promise<{ success: boolean; error?: string }> {
    try {
        await updateDoc(doc(db, 'users', userId), { status });
        return { success: true };
    } catch {
        logger.error('setUserStatus error');
        return { success: false, error: 'No se pudo cambiar el estado de la cuenta' };
    }
}

/** Pone en 0 el contador de reportes (p. ej. tras revisar que eran infundados). */
export async function resetReportCount(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
        await updateDoc(doc(db, 'users', userId), { reportCount: 0 });
        return { success: true };
    } catch {
        logger.error('resetReportCount error');
        return { success: false, error: 'No se pudieron restablecer los reportes' };
    }
}
