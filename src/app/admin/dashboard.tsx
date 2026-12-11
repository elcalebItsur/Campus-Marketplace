import React, { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'expo-router';
import { isAdminRole } from '@/types/role';
import { AdminDashboardView } from '@/components/admin/AdminDashboardView';
import { useBottomSpace } from '@/hooks/useBottomSpace';

export default function AdminDashboard() {
    const { user } = useAuth();
    const router = useRouter();
    const bottomSpace = useBottomSpace();

    useEffect(() => {
        if (!user || !isAdminRole(user.role)) {
            router.back();
        }
    }, [user]);

    if (!user || !isAdminRole(user.role)) return null;

    return <AdminDashboardView bottomSpace={bottomSpace} />;
}
