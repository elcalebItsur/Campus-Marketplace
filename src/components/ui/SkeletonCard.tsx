import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { colors } from '@/theme/colors';
import { radius } from '@/theme/tokens';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface SkeletonCardProps {
    numColumns?: number;
    cardWidth?: number;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ numColumns = 2, cardWidth: measuredCardWidth }) => {
    const { width } = useWindowDimensions();
    const opacity = useRef(new Animated.Value(0.5)).current;
    const reduceMotion = useReducedMotion();

    const horizontalPadding = 32;
    const gap = 12;
    const cardWidth = measuredCardWidth ?? (width - horizontalPadding - (numColumns - 1) * gap) / numColumns;

    useEffect(() => {
        if (reduceMotion) return;
        const animation = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, {
                    toValue: 0.7,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 0.3,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ])
        );
        animation.start();
        return () => animation.stop();
    }, [opacity, reduceMotion]);

    return (
        <View style={[styles.card, { width: cardWidth }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Animated.View style={[styles.image, { opacity }]} />
            <View style={styles.content}>
                <Animated.View style={[styles.pill, { opacity }]} />
                <Animated.View style={[styles.title, { opacity }]} />
                <Animated.View style={[styles.titleShort, { opacity }]} />
                <View style={styles.footer}>
                    <Animated.View style={[styles.avatar, { opacity }]} />
                    <Animated.View style={[styles.name, { opacity }]} />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.border,
    },
    image: {
        width: '100%',
        aspectRatio: 1,
        backgroundColor: colors.backgroundAlt,
    },
    content: {
        padding: 10,
        gap: 8,
    },
    pill: {
        width: 60,
        height: 16,
        borderRadius: 8,
        backgroundColor: colors.backgroundAlt,
    },
    title: {
        width: '90%',
        height: 14,
        borderRadius: 4,
        backgroundColor: colors.backgroundAlt,
    },
    titleShort: {
        width: '60%',
        height: 14,
        borderRadius: 4,
        backgroundColor: colors.backgroundAlt,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 4,
    },
    avatar: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: colors.backgroundAlt,
    },
    name: {
        width: '50%',
        height: 10,
        borderRadius: 4,
        backgroundColor: colors.backgroundAlt,
    },
});
