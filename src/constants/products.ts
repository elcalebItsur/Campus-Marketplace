import type { ProductCondition } from '@/types/product';

/** Etiquetas de condición; las mismas en publicar, filtros, tarjeta y detalle. */
export const CONDITION_LABELS: Record<ProductCondition, string> = {
    new: 'Nuevo',
    like_new: 'Como nuevo',
    good: 'Buen estado',
    acceptable: 'Aceptable',
};

export function conditionLabel(condition?: string): string {
    return (condition && CONDITION_LABELS[condition as ProductCondition]) || 'Sin especificar';
}
