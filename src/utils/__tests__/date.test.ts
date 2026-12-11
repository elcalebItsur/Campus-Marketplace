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
