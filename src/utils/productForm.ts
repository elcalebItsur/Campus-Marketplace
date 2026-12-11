import type { ProductCondition } from '@/types/product';

export interface ProductFormValues {
    title: string;
    price: string;
    stock: string;
    location: string;
    description: string;
    category: string;
    condition: ProductCondition;
    imageUri: string | null;
}

export type ProductFormField = 'title' | 'price' | 'stock' | 'description' | 'category';
export type ProductFormErrors = Partial<Record<ProductFormField, string>>;

export const PRODUCT_TITLE_MAX = 80;
export const PRODUCT_DESCRIPTION_MAX = 1000;
export const PRODUCT_PRICE_MAX = 1_000_000;

/** Convierte "$1,250.50", "1 250", "99,5" → número. Devuelve NaN si no se entiende. */
export function parsePrice(raw: string): number {
    let s = (raw ?? '').replace(/[\s$]/g, '').replace(/mxn/i, '');
    if (!s) return NaN;
    // "1,250.50" → separador de miles; "99,5" → coma decimal
    if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, '');
    else if (/,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    else s = s.replace(/,/g, '');
    if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
    return Number(s);
}

/** Cantidad entera positiva; NaN si no lo es. */
export function parseStock(raw: string): number {
    const s = (raw ?? '').trim();
    if (!/^\d+$/.test(s)) return NaN;
    return Number(s);
}

/** Valida un campo; devuelve el mensaje (problema + cómo arreglarlo) o undefined. */
export function validateProductField(field: ProductFormField, v: ProductFormValues): string | undefined {
    switch (field) {
        case 'title': {
            const t = v.title.trim();
            if (!t) return 'Escribe un título, por ejemplo "Calculadora científica Casio".';
            if (t.length < 3) return 'El título debe tener al menos 3 caracteres.';
            if (t.length > PRODUCT_TITLE_MAX) return `Usa ${PRODUCT_TITLE_MAX} caracteres como máximo.`;
            return undefined;
        }
        case 'price': {
            if (!v.price.trim()) return 'Escribe el precio en pesos, por ejemplo 150.';
            const p = parsePrice(v.price);
            if (Number.isNaN(p)) return 'Usa solo números, por ejemplo 150 o 99.50.';
            if (p <= 0) return 'El precio debe ser mayor a 0.';
            if (p > PRODUCT_PRICE_MAX) return 'El precio parece demasiado alto. Revisa la cantidad.';
            return undefined;
        }
        case 'stock': {
            const n = parseStock(v.stock);
            if (Number.isNaN(n)) return 'Escribe una cantidad entera, por ejemplo 1.';
            if (n < 1) return 'Debe haber al menos 1 disponible.';
            if (n > 999) return 'Usa una cantidad menor a 1000.';
            return undefined;
        }
        case 'description': {
            const d = v.description.trim();
            if (!d) return 'Describe el estado y los detalles importantes.';
            if (d.length < 10) return 'Agrega un poco más de detalle (al menos 10 caracteres).';
            if (d.length > PRODUCT_DESCRIPTION_MAX) return `Usa ${PRODUCT_DESCRIPTION_MAX} caracteres como máximo.`;
            return undefined;
        }
        case 'category':
            return v.category ? undefined : 'Elige la categoría que mejor describe tu producto.';
    }
}

export const PRODUCT_FORM_FIELDS: ProductFormField[] = ['title', 'price', 'stock', 'category', 'description'];

export function validateProductForm(v: ProductFormValues): ProductFormErrors {
    const errors: ProductFormErrors = {};
    for (const f of PRODUCT_FORM_FIELDS) {
        const e = validateProductField(f, v);
        if (e) errors[f] = e;
    }
    return errors;
}

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
    title: '',
    price: '',
    stock: '1',
    location: '',
    description: '',
    category: '',
    condition: 'good',
    imageUri: null,
};

/** true si el formulario cambió respecto a los valores iniciales. */
export function isProductFormDirty(a: ProductFormValues, b: ProductFormValues): boolean {
    return (Object.keys(a) as (keyof ProductFormValues)[]).some((k) => a[k] !== b[k]);
}
