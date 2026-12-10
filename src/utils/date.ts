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
