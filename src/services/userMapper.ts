import { Timestamp } from 'firebase/firestore';
import { User } from '@/types/user';

function toISO(v: unknown): string | undefined {
    if (v instanceof Timestamp) return v.toDate().toISOString();
    if (typeof v === 'string') return v;
    return undefined;
}

/** Convierte un documento de /users al tipo User (Timestamps → ISO). */
export function mapUserDoc(id: string, data: Record<string, unknown>): User {
    return {
        ...(data as unknown as User),
        id,
        createdAt: toISO(data.createdAt) ?? new Date().toISOString(),
        expiresAt: toISO(data.expiresAt),
        approvedAt: toISO(data.approvedAt),
    };
}
