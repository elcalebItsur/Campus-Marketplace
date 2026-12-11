import { useFonts } from 'expo-font';
import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular';
import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_600SemiBold } from '@expo-google-fonts/archivo/600SemiBold';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';

export { fontFor } from './fontFamilies';

/** Carga las fuentes; devuelve true cuando están listas (o si fallaron, para no bloquear la app). */
export function useAppFonts(): boolean {
    const [loaded, error] = useFonts({
        Archivo_400Regular,
        Archivo_500Medium,
        Archivo_600SemiBold,
        Archivo_700Bold,
        Archivo_800ExtraBold,
    });
    return loaded || !!error;
}
