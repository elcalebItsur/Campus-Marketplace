/**
 * Pantalla que abre una notificación, según su tipo y relatedId.
 * La usan la lista de notificaciones y el toque en una notificación push.
 */
export function notificationRoute(type: string | undefined, relatedId: string | undefined): string | null {
    if (!relatedId) return null;
    if (type === 'message') return `/chat/${relatedId}`;
    if (type === 'sold' || type === 'confirmed') return `/products/${relatedId}`;
    return null;
}
