import { getEmailDomain, isValidEmailFormat } from '../validators';

describe('validators', () => {
  describe('isValidEmailFormat', () => {
    it('acepta correos bien formados', () => {
      expect(isValidEmailFormat('l20120123@alumnos.itsur.edu.mx')).toBe(true);
      expect(isValidEmailFormat('  docente@itsur.edu.mx ')).toBe(true);
    });

    it('rechaza correos mal formados', () => {
      expect(isValidEmailFormat('@itsur.edu.mx')).toBe(false);
      expect(isValidEmailFormat('alumnos.itsur.edu.mx')).toBe(false);
      expect(isValidEmailFormat('a b@itsur.edu.mx')).toBe(false);
      expect(isValidEmailFormat('a@itsur')).toBe(false);
    });
  });

  describe('getEmailDomain', () => {
    it('devuelve el dominio en minúsculas', () => {
      expect(getEmailDomain('TEST@ALUMNOS.ITSUR.EDU.MX')).toBe('alumnos.itsur.edu.mx');
      expect(getEmailDomain('profe@itsur.edu.mx')).toBe('itsur.edu.mx');
    });

    it('distingue el dominio de alumnos del de personal', () => {
      // '@alumnos.itsur.edu.mx' termina en 'itsur.edu.mx'; el dominio exacto evita confundirlos
      expect(getEmailDomain('a@alumnos.itsur.edu.mx')).not.toBe('itsur.edu.mx');
    });

    it('devuelve null para correos inválidos', () => {
      expect(getEmailDomain('sin-arroba')).toBeNull();
      expect(getEmailDomain('')).toBeNull();
    });
  });
});
