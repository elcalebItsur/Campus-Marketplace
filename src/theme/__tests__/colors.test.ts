import { colors } from '../colors';

// Contraste WCAG 2.x: los tokens de texto deben cumplir AA sobre las superficies donde se usan.
function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
}

describe('contraste de la paleta', () => {
    const surfaces = { surface: colors.surface, background: colors.background };
    const texts = ['text', 'textSecondary', 'textMuted', 'primary', 'error', 'success', 'warning', 'info'] as const;

    for (const t of texts) {
        for (const [name, bg] of Object.entries(surfaces)) {
            test(`${t} sobre ${name} ≥ 4.5:1`, () => {
                expect(contrast(colors[t], bg)).toBeGreaterThanOrEqual(4.5);
            });
        }
    }

    test('texto blanco sobre primary y error ≥ 4.5:1', () => {
        expect(contrast(colors.textOnDark, colors.primary)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(colors.textOnDark, colors.error)).toBeGreaterThanOrEqual(4.5);
    });

    test('dorado solo con texto primary encima (≥ 4.5:1)', () => {
        expect(contrast(colors.primary, colors.accent)).toBeGreaterThanOrEqual(4.5);
    });

    test('borde de inputs distinguible (≥ 3:1, WCAG 1.4.11)', () => {
        expect(contrast(colors.borderStrong, colors.surface)).toBeGreaterThanOrEqual(3);
    });
});
