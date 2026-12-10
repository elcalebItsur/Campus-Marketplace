/**
 * adminService.ts — Aggregate stats for the Admin Dashboard.
 * All functions require admin-level Firestore access (enforced by security rules).
 */
import {
    collection,
    getDocs,
    query,
    where,
    getCountFromServer,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { logger } from '@/utils/logger';

export interface AdminStats {
    totalUsers: number;
    activeProducts: number;
    pendingReports: number;
    totalTransactions: number;
    completedTransactions: number;
    pendingExternals: number;
}

/**
 * Fetch a school's dashboard stats in parallel.
 * Uses `getCountFromServer` (Firestore count aggregation) for efficiency.
 */
export async function getAdminStats(schoolId: string): Promise<AdminStats> {
    try {
        const bySchool = where('schoolId', '==', schoolId);
        const [
            usersSnap,
            activeProductsSnap,
            pendingReportsSnap,
            totalTxSnap,
            completedTxSnap,
            pendingExternalsSnap,
        ] = await Promise.all([
            getCountFromServer(query(collection(db, 'users'), bySchool)),
            getCountFromServer(query(collection(db, 'products'), bySchool, where('status', '==', 'active'))),
            getCountFromServer(query(collection(db, 'reports'), bySchool, where('status', '==', 'pending'))),
            getCountFromServer(query(collection(db, 'transactions'), bySchool)),
            getCountFromServer(query(collection(db, 'transactions'), bySchool, where('status', '==', 'completed'))),
            getCountFromServer(query(collection(db, 'users'), bySchool, where('role', '==', 'EXTERNAL'), where('status', '==', 'pending'))),
        ]);

        return {
            totalUsers: usersSnap.data().count,
            activeProducts: activeProductsSnap.data().count,
            pendingReports: pendingReportsSnap.data().count,
            totalTransactions: totalTxSnap.data().count,
            completedTransactions: completedTxSnap.data().count,
            pendingExternals: pendingExternalsSnap.data().count,
        };
    } catch (err) {
        logger.error('getAdminStats error:', err);
        return {
            totalUsers: 0,
            activeProducts: 0,
            pendingReports: 0,
            totalTransactions: 0,
            completedTransactions: 0,
            pendingExternals: 0,
        };
    }
}
