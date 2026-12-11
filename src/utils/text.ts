/**
 * Removes accents and converts to lowercase for easy searching.
 */
export const normalizeText = (s: string): string => {
    if (!s) return '';
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
};

/**
 * Formats a number as a currency string (MXN).
 */
export const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
    }).format(price);
};

/**
 * Formats a 1–5 rating with one decimal, as written in es-MX ("4.5").
 */
export const formatRating = (rating: number): string => {
    return new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rating);
};

/**
 * Accessible description of a rating, e.g. "4.5 de 5 estrellas, 3 reseñas".
 */
export const describeRating = (rating: number, count?: number): string => {
    const base = `${formatRating(rating)} de 5 estrellas`;
    if (count == null) return base;
    return `${base}, ${count} ${count === 1 ? 'reseña' : 'reseñas'}`;
};
