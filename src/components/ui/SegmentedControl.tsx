import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform, ViewStyle } from 'react-native';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import { fontFor } from '@/theme/fonts';
import { focusRing, radius } from '@/theme/tokens';

interface Option<K extends string> {
    key: K;
    label: string;
}

/** Control segmentado (pestañas cortas dentro de una pantalla). Flat: fondo gris, segmento activo blanco con borde. */
export function SegmentedControl<K extends string>({
    options, value, onChange, accessibilityLabel, stretch = false,
}: {
    options: Option<K>[];
    value: K;
    onChange: (key: K) => void;
    accessibilityLabel?: string;
    /** true: los segmentos ocupan todo el ancho (móvil). */
    stretch?: boolean;
}) {
    return (
        <View style={[styles.root, stretch && styles.rootStretch]} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
            {options.map((o) => (
                <Segment key={o.key} label={o.label} selected={o.key === value} onPress={() => onChange(o.key)} stretch={stretch} />
            ))}
        </View>
    );
}

function Segment({ label, selected, onPress, stretch }: { label: string; selected: boolean; onPress: () => void; stretch: boolean }) {
    const [focused, setFocused] = useState(false);
    return (
        <Pressable
            onPress={onPress}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.segment,
                stretch && styles.segmentStretch,
                (hovered || pressed) && !selected && styles.segmentHover,
                selected && styles.segmentSelected,
                focused && focusRing,
                webTransition,
            ]}
        >
            <Text style={[styles.text, selected && styles.textSelected]} numberOfLines={1}>{label}</Text>
        </Pressable>
    );
}

const webTransition = (Platform.OS === 'web' ? { transitionProperty: 'background-color', transitionDuration: '150ms', cursor: 'pointer' } : {}) as ViewStyle;

const styles = StyleSheet.create({
    root: {
        flexDirection: 'row', backgroundColor: colors.backgroundAlt, borderRadius: radius.sm, padding: 4, gap: 4,
        alignSelf: 'flex-start', maxWidth: '100%',
    },
    rootStretch: { alignSelf: 'stretch' },
    segment: {
        minHeight: 38, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 1,
        borderWidth: 1, borderColor: 'transparent',
    },
    segmentStretch: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: 10 },
    segmentHover: { backgroundColor: 'rgba(255,255,255,0.6)' },
    segmentSelected: { backgroundColor: colors.surface, borderColor: colors.border },
    text: { ...typography.presets.label, color: colors.textSecondary },
    textSelected: { color: colors.primary, fontFamily: fontFor('700'), fontWeight: '700' },
});
