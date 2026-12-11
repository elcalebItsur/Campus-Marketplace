import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { colors } from '@/theme/colors';
import { elevation, focusRing, layout, motion, radius } from '@/theme/tokens';
import { fontFor } from '@/theme/fonts';
import { FLOATING_TAB_BAR_HEIGHT, FLOATING_TAB_BAR_MAX_WIDTH, useTabBarOffset } from '@/hooks/useTabBarSpace';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Barra de pestañas flotante de cristal, igual en iOS, Android, Expo Go, navegador móvil y PWA.
 *
 * - Respeta las áreas seguras: se separa del indicador de inicio / barra de gestos (abajo)
 *   y de los bordes redondeados o la cámara en horizontal (izquierda y derecha).
 * - En tablet se centra con un ancho máximo para no estirarse de borde a borde.
 * - En escritorio (web ancho) no se dibuja: la navegación es el menú lateral.
 * - Se oculta mientras el teclado está abierto (Android y iOS) para no tapar el campo activo.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
    const { width } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const bottom = useTabBarOffset();
    const keyboardOpen = useKeyboardOpen();

    const isDesktopWeb = Platform.OS === 'web' && width > layout.desktopBreakpoint;
    if (isDesktopWeb || keyboardOpen) return null;

    return (
        <View
            pointerEvents="box-none"
            style={[
                styles.wrapper,
                {
                    bottom,
                    left: Math.max(insets.left, 12),
                    right: Math.max(insets.right, 12),
                },
            ]}
        >
            <GlassSurface style={styles.bar} accessibilityRole="tablist">
                {state.routes.map((route, index) => {
                    const { options } = descriptors[route.key];
                    const focused = state.index === index;
                    const label =
                        typeof options.tabBarLabel === 'string' ? options.tabBarLabel : options.title ?? route.name;
                    const badge = options.tabBarBadge;
                    const color = focused ? colors.primary : colors.textMuted;

                    const onPress = () => {
                        const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                        if (!focused && !event.defaultPrevented) {
                            navigation.navigate(route.name, route.params);
                        }
                    };
                    const onLongPress = () => navigation.emit({ type: 'tabLongPress', target: route.key });

                    const badgeText = badge === undefined ? undefined : Number(badge) > 9 ? '9+' : String(badge);
                    const a11yLabel = badgeText ? `${label}, ${badgeText} sin leer` : label;

                    return (
                        <TabItem
                            key={route.key}
                            label={label}
                            accessibilityLabel={a11yLabel}
                            focused={focused}
                            onPress={onPress}
                            onLongPress={onLongPress}
                            testID={options.tabBarButtonTestID}
                        >
                            <View>
                                {options.tabBarIcon?.({ focused, color, size: 24 })}
                                {badgeText ? (
                                    <View style={styles.badge}>
                                        <Text style={styles.badgeText}>{badgeText}</Text>
                                    </View>
                                ) : null}
                            </View>
                            <Text style={[styles.label, { color }, focused && styles.labelActive]} numberOfLines={1}>
                                {label}
                            </Text>
                        </TabItem>
                    );
                })}
            </GlassSurface>
        </View>
    );
}

function TabItem({
    children,
    label,
    accessibilityLabel,
    focused,
    onPress,
    onLongPress,
    testID,
}: {
    children: React.ReactNode;
    label: string;
    accessibilityLabel: string;
    focused: boolean;
    onPress: () => void;
    onLongPress: () => void;
    testID?: string;
}) {
    const reducedMotion = useReducedMotion();
    const [focusVisible, setFocusVisible] = useState(false);

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            onFocus={() => setFocusVisible(true)}
            onBlur={() => setFocusVisible(false)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={accessibilityLabel}
            testID={testID}
            nativeID={`tab-${label}`}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.item,
                focused && styles.itemActive,
                hovered && !focused && styles.itemHover,
                pressed && styles.itemPressed,
                pressed && !reducedMotion && styles.itemPressedScale,
                focusVisible && focusRing,
                webTransition,
            ]}
        >
            {children}
        </Pressable>
    );
}

/** true mientras el teclado en pantalla está visible (solo nativo; en web el navegador lo gestiona). */
function useKeyboardOpen(): boolean {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (Platform.OS === 'web') return;
        const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
        const s = Keyboard.addListener(showEvt, () => setOpen(true));
        const h = Keyboard.addListener(hideEvt, () => setOpen(false));
        return () => {
            s.remove();
            h.remove();
        };
    }, []);
    return open;
}

const webTransition = (Platform.OS === 'web'
    ? { transitionDuration: `${motion.fast}ms`, transitionProperty: 'background-color, transform', cursor: 'pointer' }
    : {}) as ViewStyle;

const styles = StyleSheet.create({
    wrapper: {
        position: 'absolute',
        alignItems: 'center',
    },
    bar: {
        width: '100%',
        maxWidth: FLOATING_TAB_BAR_MAX_WIDTH,
        height: FLOATING_TAB_BAR_HEIGHT,
        borderRadius: radius.lg,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        gap: 4,
        ...elevation.floating,
    },
    item: {
        flex: 1,
        height: FLOATING_TAB_BAR_HEIGHT - 12,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
    },
    itemActive: {
        backgroundColor: colors.primaryTint,
    },
    itemHover: {
        backgroundColor: 'rgba(0, 51, 102, 0.05)',
    },
    itemPressed: {
        backgroundColor: 'rgba(0, 51, 102, 0.1)',
    },
    itemPressedScale: {
        transform: [{ scale: 0.96 }],
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        fontFamily: fontFor('600'),
    },
    labelActive: {
        fontWeight: '700',
        fontFamily: fontFor('700'),
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -10,
        backgroundColor: colors.error,
        borderRadius: radius.pill,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: colors.surface,
    },
    badgeText: {
        color: colors.textOnDark,
        fontSize: 12,
        lineHeight: 14,
        fontWeight: '800',
        fontFamily: fontFor('800'),
    },
});
