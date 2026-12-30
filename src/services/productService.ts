import {
    collection,
    addDoc,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    updateDoc,
    deleteDoc,
    increment,
    serverTimestamp,
    onSnapshot,
    runTransaction,
    Timestamp,
    limit,
    orderBy,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Product, ProductStatus } from '@/types/product';
import { uploadImage, deleteImageByUrl } from './storageService';
import { logger } from '@/utils/logger';

const COLLECTION = 'products';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mapProduct(d: { id: string; data(): Record<string, unknown> }): Product {
    const data = d.data();
    // Handle Firestore Timestamp to ISO string
    let createdAt = new Date().toISOString();
    if (data.createdAt instanceof Timestamp) {
        createdAt = data.createdAt.toDate().toISOString();
    } else if (typeof data.createdAt === 'string') {
        createdAt = data.createdAt;
    }

    return {
        id: d.id,
        ...data,
        createdAt,
    } as Product;
}

/** Get all active products of a school, newest first */
export const getProducts = async (schoolId: string): Promise<Product[]> => {
    try {
        const q = query(
            collection(db, COLLECTION),
            where('schoolId', '==', schoolId),
            where('status', '==', 'active'),
            limit(200)
        );
        const snap = await getDocs(q);
        const products = snap.docs.map(d => ({ id: d.id, ...d.data() } as Product));
        // Sort client-side to avoid needing a composite Firestore index
        return products.sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    } catch (error) {
        logger.error('getProducts error');
        return [];
    }
};

/** Get single product by id and increment its view count */
export const getProductById = async (id: string): Promise<Product | undefined> => {
    try {
        const ref = doc(db, COLLECTION, id);
        const snap = await getDoc(ref);
        if (!snap.exists()) return undefined;
        // Increment view count (fire-and-forget, no await)
        updateDoc(ref, { viewCount: increment(1) }).catch(() => { });
        return { id: snap.id, ...snap.data() } as Product;
    } catch (error) {
        logger.error('getProductById error');
        return undefined;
    }
};

/** Get products for a specific seller (schoolId is required by the security rules) */
export const getMyProducts = async (userId: string, schoolId: string): Promise<Product[]> => {
    try {
        const q = query(
            collection(db, COLLECTION),
            where('schoolId', '==', schoolId),
            where('sellerId', '==', userId)
        );
        const snap = await getDocs(q);
        const products = snap.docs.map(mapProduct);
        // Sort client-side to avoid needing a composite Firestore index
        return products.sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    } catch (error) {
        logger.error('getMyProducts error');
        return [];
    }
};

// ─── Real-time Subscriptions ──────────────────────────────────────────────────

/** Cuántos productos más se cargan cada vez que el catálogo pide otra página */
export const PRODUCTS_PAGE_SIZE = 40;

/** Tope de la consulta de respaldo (sin orden en el servidor) */
const LEGACY_LIMIT = 200;

export interface ProductsPageInfo {
    /** Puede haber más productos además de los cargados */
    hasMore: boolean;
    hasError?: boolean;
}

/**
 * Suscribe al catálogo de una escuela, del más reciente al más antiguo,
 * con los primeros `maxItems` productos. Para cargar otra página se vuelve
 * a suscribir con un `maxItems` mayor (así la lista sigue en tiempo real).
 *
 * Usa el índice compuesto schoolId + status + createdAt (firestore.indexes.json).
 * Si el índice todavía no está publicado (failed-precondition), cae a la
 * consulta anterior: hasta 200 productos ordenados en el cliente.
 */
export const subscribeToProducts = (
    schoolId: string,
    maxItems: number,
    callback: (products: Product[], info: ProductsPageInfo) => void
): () => void => {
    const base = [
        where('schoolId', '==', schoolId),
        where('status', '==', 'active'),
    ] as const;
    let unsubscribe: () => void = () => { };
    let cancelled = false;

    const subscribeLegacy = () => {
        const q = query(collection(db, COLLECTION), ...base, limit(LEGACY_LIMIT));
        unsubscribe = onSnapshot(q, (snap) => {
            const products = snap.docs.map(mapProduct).sort((a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            callback(products, { hasMore: false });
        }, (err) => {
            logger.error('subscribeToProducts (respaldo) error:', err);
            callback([], { hasMore: false, hasError: true });
        });
    };

    const q = query(collection(db, COLLECTION), ...base, orderBy('createdAt', 'desc'), limit(maxItems));
    unsubscribe = onSnapshot(q, (snap) => {
        callback(snap.docs.map(mapProduct), { hasMore: snap.size >= maxItems });
    }, (err) => {
        if ((err as { code?: string }).code === 'failed-precondition' && !cancelled) {
            logger.warn('Falta el índice de products (schoolId, status, createdAt); usando la consulta sin paginar');
            subscribeLegacy();
            return;
        }
        logger.error('subscribeToProducts error:', err);
        callback([], { hasMore: false, hasError: true });
    });

    return () => {
        cancelled = true;
        unsubscribe();
    };
};

/** Subscribe to a specific product by ID */
export const subscribeToProductById = (
    id: string,
    callback: (product: Product | undefined) => void
): () => void => {
    const ref = doc(db, COLLECTION, id);
    return onSnapshot(ref, (snap) => {
        if (!snap.exists()) {
            callback(undefined);
            return;
        }
        // Increment view count handled separately in getProductById if needed,
        // but for real-time we just map the data.
        callback(mapProduct(snap));
    }, (err) => {
        logger.error('subscribeToProductById error');
        callback(undefined);
    });
};

/** Subscribe to products for a specific seller */
export const subscribeToMyProducts = (
    userId: string,
    schoolId: string,
    callback: (products: Product[]) => void
): () => void => {
    const q = query(
        collection(db, COLLECTION),
        where('schoolId', '==', schoolId),
        where('sellerId', '==', userId)
    );

    return onSnapshot(q, (snap) => {
        const products = snap.docs.map(mapProduct);
        const sorted = products.sort((a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        callback(sorted);
    }, (err) => {
        logger.error('subscribeToMyProducts error');
        callback([]);
    });
};

/** Create a new product, uploading a single image first if provided */
export const createProduct = async (
    productData: Omit<Product, 'id' | 'createdAt' | 'status' | 'viewCount'>
): Promise<{ success: boolean; product?: Product; error?: string }> => {
    try {
        // Validación de longitud de campos
        const title = (productData as any).title || '';
        const description = (productData as any).description || '';
        if (title.length > 200) return { success: false, error: 'El título es muy largo (máx. 200 caracteres)' };
        if (description.length > 5000) return { success: false, error: 'La descripción es muy larga (máx. 5000 caracteres)' };

        let imageUrls: string[] = [];

        // Limit to 1 image max
        const rawImages = productData.images ?? [];
        const firstImage = rawImages[0];

        if (firstImage) {
            if (firstImage.startsWith('data:')) {
                // Already a data URI (base64), use directly
                imageUrls = [firstImage];
            } else if (firstImage.startsWith('http://') || firstImage.startsWith('https://')) {
                // Remote URL, use directly
                imageUrls = [firstImage];
            } else {
                // Local file URI — compress and convert to base64 data URI
                const dataUri = await uploadImage(firstImage);
                if (dataUri) imageUrls = [dataUri];
            }
        }

        // Strip undefined values (e.g. empty location): Firestore rejects them
        const defined = Object.fromEntries(Object.entries(productData).filter(([, v]) => v !== undefined));
        const payload = {
            ...defined,
            images: imageUrls,
            status: 'active',
            viewCount: 0,
            stock: productData.stock ?? 1,
            isFeatured: false,
            createdAt: serverTimestamp(),
        };

        const ref = await addDoc(collection(db, COLLECTION), payload);
        const newProduct = { id: ref.id, ...payload, createdAt: new Date().toISOString() } as unknown as Product;
        return { success: true, product: newProduct };
    } catch (error) {
        logger.error('createProduct error');
        return { success: false, error: 'No se pudo guardar el producto' };
    }
};

/** Update any fields on a product (seller only) */
export const updateProduct = async (
    id: string,
    data: Partial<Omit<Product, 'id' | 'sellerId' | 'schoolId' | 'createdAt'>>
): Promise<{ success: boolean; error?: string }> => {
    try {
        // Strip undefined values: Firestore rejects them
        const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
        await updateDoc(doc(db, COLLECTION, id), clean);
        return { success: true };
    } catch (error) {
        logger.error('updateProduct error');
        return { success: false, error: 'No se pudo actualizar el producto' };
    }
};

/** Convenience: change product status */
export const updateProductStatus = async (
    id: string,
    status: ProductStatus
): Promise<{ success: boolean; error?: string }> => {
    return updateProduct(id, { status });
};

/** Delete a product and its associated image from Storage */
export const deleteProduct = async (
    id: string
): Promise<{ success: boolean; error?: string }> => {
    try {
        // First fetch the product to get its image URL
        const ref = doc(db, COLLECTION, id);
        const snap = await getDoc(ref);

        if (snap.exists()) {
            const data = snap.data() as Product;
            // Delete associated image from Storage
            const imageUrl = data.images?.[0];
            if (imageUrl) {
                await deleteImageByUrl(imageUrl);
            }
        }

        // Delete the Firestore document
        await deleteDoc(ref);
        return { success: true };
    } catch (error) {
        logger.error('deleteProduct error');
        return { success: false, error: 'No se pudo eliminar el producto' };
    }
};

/** 
 * Safely reduce stock using a transaction. 
 * If stock reaches 0, status is set to 'sold'.
 */
export const reduceProductStock = async (
    productId: string,
    quantity: number
): Promise<{ success: boolean; newStock: number; error?: string }> => {
    try {
        const productRef = doc(db, COLLECTION, productId);
        
        return await runTransaction(db, async (transaction) => {
            const productDoc = await transaction.get(productRef);
            if (!productDoc.exists()) {
                throw new Error('El producto no existe');
            }

            const data = productDoc.data() as Product;
            const currentStock = data.stock ?? 1;
            const newStock = Math.max(0, currentStock - quantity);

            const update: Partial<Product> = { stock: newStock };
            if (newStock <= 0) {
                update.status = 'sold';
            }

            transaction.update(productRef, update);
            return { success: true, newStock };
        });
    } catch (error: any) {
        logger.error('reduceProductStock error:', error);
        return { success: false, newStock: 0, error: error.message || 'No se pudo actualizar el stock' };
    }
};
