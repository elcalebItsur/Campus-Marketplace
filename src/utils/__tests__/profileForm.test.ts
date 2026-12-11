import { normalizePhone, validatePhone, validateBio } from '@/utils/profileForm';

describe('normalizePhone', () => {
    it('quita espacios, guiones y paréntesis', () => expect(normalizePhone('(445) 123-45 67')).toBe('4451234567'));
    it('quita la lada +52', () => expect(normalizePhone('+52 445 123 4567')).toBe('4451234567'));
});

describe('validatePhone', () => {
    it('es opcional', () => expect(validatePhone('  ')).toBeUndefined());
    it('acepta 10 dígitos con formato', () => expect(validatePhone('445 123 4567')).toBeUndefined());
    it('rechaza otra longitud y dice cuántos lleva', () => expect(validatePhone('445123')).toMatch(/llevas 6/));
});

describe('validateBio', () => {
    it('limita a 500', () => {
        expect(validateBio('a'.repeat(500))).toBeUndefined();
        expect(validateBio('a'.repeat(501))).toMatch(/500/);
    });
});
