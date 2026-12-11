import { TextStyle } from 'react-native';
import { fontFor } from './fontFamilies';

export const typography = {
    sizes: {
        xs: 12,
        sm: 13,
        md: 15,
        lg: 18,
        xl: 22,
        xxl: 28,
        xxxl: 36,
    },
    weights: {
        regular: '400' as TextStyle['fontWeight'],
        medium: '500' as TextStyle['fontWeight'],
        semibold: '600' as TextStyle['fontWeight'],
        bold: '700' as TextStyle['fontWeight'],
        heavy: '800' as TextStyle['fontWeight'],
    },
    lineHeights: {
        tight: 1.2,
        normal: 1.5,
        loose: 1.8,
    },
    // Named presets
    presets: {
        screenTitle: {
            fontSize: 22,
            fontWeight: '700' as TextStyle['fontWeight'],
            fontFamily: fontFor('700'),
            letterSpacing: -0.3,
        },
        sectionTitle: {
            fontSize: 16,
            fontWeight: '600' as TextStyle['fontWeight'],
            fontFamily: fontFor('600'),
            letterSpacing: 0,
        },
        body: {
            fontSize: 15,
            fontWeight: '400' as TextStyle['fontWeight'],
            fontFamily: fontFor('400'),
        },
        bodyMedium: {
            fontSize: 15,
            fontWeight: '500' as TextStyle['fontWeight'],
            fontFamily: fontFor('500'),
        },
        caption: {
            fontSize: 13,
            fontWeight: '400' as TextStyle['fontWeight'],
            fontFamily: fontFor('400'),
        },
        label: {
            fontSize: 14,
            fontWeight: '500' as TextStyle['fontWeight'],
            fontFamily: fontFor('500'),
            letterSpacing: 0,
        },
        price: {
            fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
            fontSize: 18,
            fontWeight: '700' as TextStyle['fontWeight'],
            fontFamily: fontFor('700'),
        },
    },
};
