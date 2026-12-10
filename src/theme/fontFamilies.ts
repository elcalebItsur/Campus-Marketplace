import type { TextStyle } from 'react-native';

// Archivo (Omnibus-Type): grotesca de señalética, una sola familia en 5 pesos.
// En nativo cada peso es una familia distinta, así que fontWeight sola no basta:
// los estilos de texto llevan fontFamily: fontFor(peso).
const FAMILIES: Record<string, string> = {
    '400': 'Archivo_400Regular',
    '500': 'Archivo_500Medium',
    '600': 'Archivo_600SemiBold',
    '700': 'Archivo_700Bold',
    '800': 'Archivo_800ExtraBold',
    '900': 'Archivo_800ExtraBold',
};

/** Familia de Archivo que corresponde a un fontWeight. */
export function fontFor(weight: TextStyle['fontWeight'] = '400'): string {
    const key = weight === 'bold' ? '700' : weight === 'normal' ? '400' : String(weight);
    if (FAMILIES[key]) return FAMILIES[key];
    const n = Number(key);
    if (!Number.isFinite(n) || n < 450) return FAMILIES['400'];
    return FAMILIES[String(Math.min(800, Math.round(n / 100) * 100))];
}
