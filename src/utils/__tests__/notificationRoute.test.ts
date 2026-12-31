import { notificationRoute } from '../notificationRoute';

describe('notificationRoute', () => {
    test('mensajes abren el chat', () => {
        expect(notificationRoute('message', 'a_b')).toBe('/chat/a_b');
    });
    test('ventas y confirmaciones abren el producto', () => {
        expect(notificationRoute('sold', 'p1')).toBe('/products/p1');
        expect(notificationRoute('confirmed', 'p1')).toBe('/products/p1');
    });
    test('sin relatedId o de otro tipo no abre nada', () => {
        expect(notificationRoute('message', undefined)).toBeNull();
        expect(notificationRoute('general', 'x')).toBeNull();
        expect(notificationRoute('report_resolved', 'x')).toBeNull();
        expect(notificationRoute(undefined, 'x')).toBeNull();
    });
});
