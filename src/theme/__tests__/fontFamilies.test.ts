import { fontFor } from '../fontFamilies';

describe('fontFor', () => {
    test('cada peso usa su archivo de Archivo', () => {
        expect(fontFor('400')).toBe('Archivo_400Regular');
        expect(fontFor('600')).toBe('Archivo_600SemiBold');
        expect(fontFor('800')).toBe('Archivo_800ExtraBold');
    });

    test('sin peso, normal y bold', () => {
        expect(fontFor()).toBe('Archivo_400Regular');
        expect(fontFor('normal')).toBe('Archivo_400Regular');
        expect(fontFor('bold')).toBe('Archivo_700Bold');
    });

    test('pesos fuera de la familia caen en el más cercano', () => {
        expect(fontFor('300')).toBe('Archivo_400Regular');
        expect(fontFor('900')).toBe('Archivo_800ExtraBold');
        expect(fontFor(650 as never)).toBe('Archivo_700Bold');
    });
});
