/** "Hoy", "Ayer" o "Jueves, 10 de diciembre" (solo la primera letra en mayúscula). */
export function formatDayLabel(d: Date, today: Date = new Date()): string {
    const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diffDays = Math.round((startOf(today) - startOf(d)) / 86_400_000);
    if (diffDays === 0) return 'Hoy';
    if (diffDays === 1) return 'Ayer';
    const label = d.toLocaleDateString('es-MX', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : null),
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "Ahora", "Hace 5 min", "Hace 3 h" o la hora ("14:05") si fue hace más de un día. */
export function formatRelativeTime(d: Date, now: Date = new Date()): string {
    const diffMin = Math.floor((now.getTime() - d.getTime()) / 60_000);
    if (diffMin < 1) return 'Ahora';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Hace ${diffH} h`;
    return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}
