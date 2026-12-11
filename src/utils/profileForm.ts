export const BIO_MAX = 500;
export const MAJOR_MAX = 100;

/** Deja solo dígitos y quita la lada de país +52 / 52 si viene con 12 dígitos. */
export function normalizePhone(raw: string): string {
    const digits = (raw ?? '').replace(/\D/g, '');
    return digits.length === 12 && digits.startsWith('52') ? digits.slice(2) : digits;
}

/** Mensaje de error del teléfono (opcional) o undefined si es válido. */
export function validatePhone(raw: string): string | undefined {
    if (!raw.trim()) return undefined;
    const digits = normalizePhone(raw);
    if (digits.length !== 10) return `Escribe 10 dígitos, por ejemplo 445 123 4567 (llevas ${digits.length}).`;
    return undefined;
}

export function validateBio(raw: string): string | undefined {
    return raw.trim().length > BIO_MAX ? `Usa ${BIO_MAX} caracteres como máximo.` : undefined;
}

export function validateMajor(raw: string): string | undefined {
    return raw.trim().length > MAJOR_MAX ? `Usa ${MAJOR_MAX} caracteres como máximo.` : undefined;
}
