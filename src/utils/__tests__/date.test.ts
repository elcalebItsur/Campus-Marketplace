import { formatDayLabel } from '../date';

describe('formatDayLabel', () => {
    const today = new Date(2026, 11, 10, 15, 0); // jueves 10 de diciembre de 2026

    test('hoy y ayer', () => {
        expect(formatDayLabel(new Date(2026, 11, 10, 8, 30), today)).toBe('Hoy');
        expect(formatDayLabel(new Date(2026, 11, 9, 23, 59), today)).toBe('Ayer');
    });

    test('otros días: solo la primera letra en mayúscula', () => {
        const label = formatDayLabel(new Date(2026, 11, 7), today);
        expect(label.charAt(0)).toBe(label.charAt(0).toUpperCase());
        expect(label).toMatch(/diciembre/);
        expect(label).not.toMatch(/De Diciembre/);
    });

    test('otro año incluye el año', () => {
        expect(formatDayLabel(new Date(2025, 0, 3), today)).toMatch(/2025/);
    });
});

describe('formatRelativeTime', () => {
    const { formatRelativeTime } = require('@/utils/date');
    const now = new Date(2026, 11, 10, 12, 0, 0);
    it('menos de un minuto', () => expect(formatRelativeTime(new Date(2026, 11, 10, 11, 59, 30), now)).toBe('Ahora'));
    it('minutos', () => expect(formatRelativeTime(new Date(2026, 11, 10, 11, 55), now)).toBe('Hace 5 min'));
    it('horas', () => expect(formatRelativeTime(new Date(2026, 11, 10, 9, 0), now)).toBe('Hace 3 h'));
});
