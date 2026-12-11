import {
    EMPTY_PRODUCT_FORM,
    isProductFormDirty,
    parsePrice,
    parseStock,
    validateProductForm,
} from '@/utils/productForm';

describe('parsePrice', () => {
    it.each([
        ['150', 150],
        ['$150', 150],
        ['99.50', 99.5],
        ['99,5', 99.5],
        ['1,250.50', 1250.5],
        ['1 250', 1250],
        ['1,250', 1250],
        [' 20 MXN', 20],
    ])('%s → %d', (raw, n) => expect(parsePrice(raw)).toBe(n));

    it.each(['', 'abc', '12a', '1.2.3', '-5'])('%s → NaN', (raw) => expect(parsePrice(raw)).toBeNaN());
});

describe('parseStock', () => {
    it('acepta enteros', () => expect(parseStock(' 3 ')).toBe(3));
    it('rechaza decimales y texto', () => {
        expect(parseStock('1.5')).toBeNaN();
        expect(parseStock('uno')).toBeNaN();
    });
});

describe('validateProductForm', () => {
    it('marca los campos obligatorios vacíos', () => {
        const errors = validateProductForm(EMPTY_PRODUCT_FORM);
        expect(Object.keys(errors).sort()).toEqual(['category', 'description', 'price', 'title']);
    });

    it('acepta un formulario completo', () => {
        const errors = validateProductForm({
            ...EMPTY_PRODUCT_FORM,
            title: 'Calculadora',
            price: '$350',
            stock: '2',
            description: 'Funciona perfecto, con pilas nuevas.',
            category: 'electronica',
        });
        expect(errors).toEqual({});
    });

    it('rechaza precio 0 y stock 0', () => {
        const errors = validateProductForm({ ...EMPTY_PRODUCT_FORM, price: '0', stock: '0' });
        expect(errors.price).toMatch(/mayor a 0/);
        expect(errors.stock).toMatch(/al menos 1/);
    });
});

describe('isProductFormDirty', () => {
    it('detecta cambios', () => {
        expect(isProductFormDirty(EMPTY_PRODUCT_FORM, { ...EMPTY_PRODUCT_FORM })).toBe(false);
        expect(isProductFormDirty(EMPTY_PRODUCT_FORM, { ...EMPTY_PRODUCT_FORM, title: 'x' })).toBe(true);
    });
});
