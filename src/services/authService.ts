import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  User as FirebaseUser,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, setDoc, getDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { INVALID_SCHOOL_EMAIL_MESSAGE, isValidEmailFormat } from '../utils/validators';
import { lookupSchoolForEmail } from './schoolService';
import { mapUserDoc } from './userMapper';
import { User } from '../types/user';
import { isAdminRole } from '../types/role';
import { logger } from '../utils/logger';

/**
 * Crea el perfil /users/{uid} a partir del dominio del correo.
 * La escuela y el rol salen de /schoolDomains; las reglas de Firestore
 * vuelven a comprobar lo mismo, así que el cliente no puede falsearlos.
 */
async function createProfile(firebaseUser: FirebaseUser, displayName: string): Promise<{ user?: User; error?: string }> {
  const email = firebaseUser.email || '';
  const membership = await lookupSchoolForEmail(email);
  if (!membership) return { error: INVALID_SCHOOL_EMAIL_MESSAGE };

  const newUser: User = {
    id: firebaseUser.uid,
    displayName,
    email,
    role: membership.role,
    schoolId: membership.schoolId,
    createdAt: new Date().toISOString(),
  };
  if (firebaseUser.photoURL) newUser.photoURL = firebaseUser.photoURL;

  await setDoc(doc(db, 'users', firebaseUser.uid), newUser);
  return { user: newUser };
}

/** Devuelve el perfil existente o lo crea. Cierra sesión si el correo no es de ninguna escuela. */
async function ensureProfile(firebaseUser: FirebaseUser): Promise<{ user?: User; error?: string }> {
  const userDocRef = doc(db, 'users', firebaseUser.uid);
  const snap = await getDoc(userDocRef);

  if (snap.exists()) {
    // Cuentas pendientes, vencidas o suspendidas sí inician sesión:
    // la app les muestra /account-status en lugar del marketplace.
    const existing = mapUserDoc(snap.id, snap.data());
    // Sincroniza la foto de Google si el perfil no tiene
    if (!existing.photoURL && firebaseUser.photoURL) {
      await setDoc(userDocRef, { photoURL: firebaseUser.photoURL }, { merge: true });
      return { user: { ...existing, photoURL: firebaseUser.photoURL } };
    }
    return { user: existing };
  }

  const result = await createProfile(firebaseUser, firebaseUser.displayName || 'Usuario Marketplace');
  if (result.error) {
    await auth.signOut();
    return { error: `${result.error} Si no eres de la escuela, regístrate con un código de invitación.` };
  }
  return result;
}

export async function registerUser(email: string, password: string, displayName: string): Promise<{ user?: User; error?: string }> {
  if (!(await lookupSchoolForEmail(email))) return { error: INVALID_SCHOOL_EMAIL_MESSAGE };

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(userCredential.user, { displayName });
    return await createProfile(userCredential.user, displayName);
  } catch (e: any) {
    let errorMessage = 'Error al registrarse';
    if (e.code === 'auth/email-already-in-use') errorMessage = 'El correo ya está registrado';
    if (e.code === 'auth/weak-password') errorMessage = 'La contraseña es muy débil';
    logger.error('registerUser error:', e.code || 'unknown');
    return { error: errorMessage };
  }
}

export async function loginUser(email: string, password: string): Promise<{ user?: User; error?: string }> {
  if (!isValidEmailFormat(email)) return { error: 'Correo inválido' };

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return await ensureProfile(userCredential.user);
  } catch (e: any) {
    let errorMessage = 'Error al iniciar sesión';
    if (e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
      errorMessage = 'Credenciales inválidas';
    }
    logger.error('loginUser error:', e.code || 'unknown');
    return { error: errorMessage };
  }
}

/**
 * Login para administradores (de escuela o de plataforma).
 * No exige correo institucional: el rol se asigna a mano en la consola de Firebase.
 */
export async function loginAdmin(email: string, password: string): Promise<{ user?: User; error?: string }> {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const userDoc = await getDoc(doc(db, 'users', userCredential.user.uid));

    if (!userDoc.exists()) {
      await auth.signOut();
      return { error: 'Perfil de usuario no encontrado en la base de datos.' };
    }

    const userData = userDoc.data() as User;
    if (!isAdminRole(userData.role)) {
      await auth.signOut();
      return { error: 'Esta cuenta no tiene permisos de administrador.' };
    }
    return { user: userData };
  } catch (e: any) {
    let errorMessage = 'Error al iniciar sesión';
    if (e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
      errorMessage = 'Credenciales inválidas';
    }
    logger.error('loginAdmin error:', e.code || 'unknown');
    return { error: errorMessage };
  }
}

/**
 * Login con Google — Version Web (signInWithPopup).
 * Solo se usa cuando Platform.OS === 'web'.
 */
export async function loginWithGoogleWeb(): Promise<{ user?: User; error?: string }> {
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    const result = await signInWithPopup(auth, provider);
    return await processGoogleUser(result.user);
  } catch (e: any) {
    logger.error('loginWithGoogleWeb error:', e.code || 'unknown');
    if (e.code === 'auth/popup-closed-by-user') {
      return { error: 'Inicio de sesión cancelado' };
    }
    return { error: 'Error al iniciar sesión con Google' };
  }
}

/**
 * Login con Google — versión nativa (recibe el idToken del SDK de Google, ver hooks/useGoogleSignIn).
 * Se llama desde el componente Login después de obtener el token.
 */
export async function loginWithGoogleNative(idToken: string): Promise<{ user?: User; error?: string }> {
  try {
    const credential = GoogleAuthProvider.credential(idToken);
    const result = await signInWithCredential(auth, credential);
    return await processGoogleUser(result.user);
  } catch (e: any) {
    logger.error('loginWithGoogleNative error:', e.code || 'unknown');
    return { error: 'Error al iniciar sesión con Google' };
  }
}

async function processGoogleUser(firebaseUser: FirebaseUser): Promise<{ user?: User; error?: string }> {
  if (!firebaseUser.email) {
    await auth.signOut();
    return { error: 'No se pudo obtener el correo de Google' };
  }
  return ensureProfile(firebaseUser);
}

export async function logoutUser() {
  await auth.signOut();
}

/**
 * Escucha la sesión y el perfil en tiempo real.
 * Mientras el perfil no exista (justo después de registrarse) se reporta `null`.
 * Un perfil pendiente, vencido o suspendido sí se reporta: AuthContext calcula
 * `access` y el layout lo manda a /account-status.
 */
export function subscribeToAuthChanges(callback: (user: User | null) => void): () => void {
  let unsubDoc: (() => void) | null = null;

  return onAuthStateChanged(auth, (firebaseUser) => {
    if (unsubDoc) {
      unsubDoc();
      unsubDoc = null;
    }

    if (!firebaseUser) {
      callback(null);
      return;
    }

    unsubDoc = onSnapshot(doc(db, 'users', firebaseUser.uid), (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapUserDoc(snap.id, snap.data()));
    }, (err) => {
      logger.error('Error subscribing to user doc:', err);
      callback(null);
    });
  });
}

/**
 * Envía el correo para restablecer la contraseña (personas externas y administradores;
 * alumnos y docentes entran con Google y no la necesitan).
 * Por seguridad no dice si el correo tiene cuenta: Firebase responde igual en ambos casos
 * cuando la protección contra enumeración está activa, y aquí se trata igual "user-not-found".
 */
export async function requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
  const clean = email.trim();
  if (!isValidEmailFormat(clean)) {
    return { success: false, error: 'Revisa el correo; debe verse como nombre@dominio.com.' };
  }
  try {
    auth.languageCode = 'es';
    await sendPasswordResetEmail(auth, clean);
    return { success: true };
  } catch (e: any) {
    const code = e?.code || 'unknown';
    // Sin cuenta: se responde igual que con cuenta para no revelar qué correos existen
    if (code === 'auth/user-not-found') return { success: true };
    logger.error('requestPasswordReset error:', code);
    if (code === 'auth/invalid-email') {
      return { success: false, error: 'Revisa el correo; debe verse como nombre@dominio.com.' };
    }
    if (code === 'auth/too-many-requests') {
      return { success: false, error: 'Pediste demasiados correos seguidos. Espera unos minutos e inténtalo de nuevo.' };
    }
    if (code === 'auth/network-request-failed') {
      return { success: false, error: 'No hay conexión. Revisa tu internet e inténtalo de nuevo.' };
    }
    return { success: false, error: 'No se pudo enviar el correo. Inténtalo de nuevo en un momento.' };
  }
}
