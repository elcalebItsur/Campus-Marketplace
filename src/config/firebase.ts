import { initializeApp } from "firebase/app";
import { getAuth, initializeAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);

// En Web usamos getAuth() normal.
// En Native usamos initializeAuth() con AsyncStorage para persistir la sesión.
let auth: Auth;
if (Platform.OS === 'web') {
    auth = getAuth(app);
} else {
    // @ts-ignore — getReactNativePersistence está disponible en runtime pero no en los tipos
    const { getReactNativePersistence } = require('firebase/auth');
    auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage)
    });
}

export const db = getFirestore(app);

// Desarrollo local: EXPO_PUBLIC_USE_EMULATORS=1 conecta con los emuladores de
// Auth y Firestore (npm run emulators + npm run seed:emulators). En un emulador
// de Android usa EXPO_PUBLIC_EMULATOR_HOST=10.0.2.2.
if (process.env.EXPO_PUBLIC_USE_EMULATORS === '1') {
    const host = process.env.EXPO_PUBLIC_EMULATOR_HOST || '127.0.0.1';
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, host, 8080);
}

export { auth };
export const storage = getStorage(app);
