/**
 * reportService.ts — Report abusive products or users.
 * Reports land in the `reports` Firestore collection.
 * Admin-only reads; any authenticated user can create.
 */
import {
    collection,
    getDoc,
    getDocs,
    increment,
    writeBatch,
    query,
    where,
    updateDoc,
    doc,
    serverTimestamp,
    Timestamp,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { Report, ReportReason, ReportStatus, ReportTargetType } from '@/types/report';
import { updateProductStatus } from './productService';
import { logger } from '@/utils/logger';

const COL = 'reports';

function toISO(v: unknown): string {
    if (!v) return new Date().toISOString();
    if (v instanceof Timestamp) return v.toDate().toISOString();
    if (typeof v === 'string') return v;
    return new Date().toISOString();
}

export interface CreateReportParams {
    reporterId: string;
    schoolId: string;
    reporterName: string;
    targetType: ReportTargetType;
    targetId: string;
    targetTitle: string;
    /** Usuario responsable (el vendedor si se reporta un producto). Suma a su reportCount. */
    targetUserId: string;
    reason: ReportReason;
    details?: string;
}

/**
 * Any user can submit a report.
 * The first report from each reporter against a user also bumps that user's
 * `reportCount` (tracked with a marker doc so it counts people, not reports);
 * externals are blocked automatically at EXTERNAL_MAX_REPORTS.
 */
export async function createReport(params: CreateReportParams): Promise<{ success: boolean; error?: string }> {
    try {
        // Validación de longitud
        if (params.details && params.details.length > 2000) {
            return { success: false, error: 'Detalle muy largo (máx. 2000 caracteres)' };
        }

        const raw: Record<string, unknown> = {
            reporterId: params.reporterId,
            reporterName: params.reporterName,
            schoolId: params.schoolId,
            targetType: params.targetType,
            targetId: params.targetId,
            targetTitle: params.targetTitle,
            targetUserId: params.targetUserId,
            reason: params.reason,
            status: 'pending' as ReportStatus,
            createdAt: serverTimestamp(),
        };
        if (params.details) raw.details = params.details;

        const batch = writeBatch(db);
        batch.set(doc(collection(db, COL)), raw);

        const markerRef = doc(db, 'users', params.targetUserId, 'reportMarkers', params.reporterId);
        if (params.targetUserId !== params.reporterId && !(await getDoc(markerRef)).exists()) {
            batch.set(markerRef, { reporterId: params.reporterId, createdAt: serverTimestamp() });
            batch.update(doc(db, 'users', params.targetUserId), { reportCount: increment(1) });
        }

        await batch.commit();
        return { success: true };
    } catch (err) {
        logger.error('createReport error');
        return { success: false, error: 'No se pudo enviar el reporte' };
    }
}

/** Admin: fetch a school's reports, optionally filtered by status */
export async function getReports(schoolId: string, status?: ReportStatus): Promise<Report[]> {
    try {
        const bySchool = where('schoolId', '==', schoolId);
        const q = status
            ? query(collection(db, COL), bySchool, where('status', '==', status))
            : query(collection(db, COL), bySchool);
        const snap = await getDocs(q);
        const reports = snap.docs.map(d => {
            const data = d.data();
            return {
                id: d.id,
                ...data,
                createdAt: toISO(data.createdAt),
                reviewedAt: data.reviewedAt ? toISO(data.reviewedAt) : undefined,
            } as Report;
        });
        return reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch (err) {
        logger.error('getReports error');
        return [];
    }
}

/** Admin: update report status (reviewed / dismissed) */
export async function updateReportStatus(
    reportId: string,
    status: ReportStatus,
): Promise<{ success: boolean; error?: string }> {
    try {
        await updateDoc(doc(db, COL, reportId), {
            status,
            reviewedAt: serverTimestamp(),
        });
        return { success: true };
    } catch (err) {
        logger.error('updateReportStatus error');
        return { success: false, error: 'No se pudo actualizar el reporte' };
    }
}

/** Admin: remove a flagged product from the marketplace */
export async function adminDeleteProduct(productId: string): Promise<{ success: boolean; error?: string }> {
    try {
        // We mark it as 'deleted' (standard status) rather than hard-deleting
        const { error } = await updateProductStatus(productId, 'deleted');
        if (error) return { success: false, error };
        return { success: true };
    } catch (err) {
        logger.error('adminDeleteProduct error');
        return { success: false, error: 'No se pudo eliminar el producto' };
    }
}
