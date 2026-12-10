import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** true si la persona pidió reducir el movimiento (sistema o navegador). Las animaciones decorativas se omiten. */
export function useReducedMotion(): boolean {
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled().then((v) => mounted && setReduced(v)).catch(() => {});
        const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
        return () => {
            mounted = false;
            sub?.remove?.();
        };
    }, []);
    return reduced;
}
