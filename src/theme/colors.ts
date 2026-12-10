// Paleta Marketplace ITSUR — Hybrid UI (Flat + Glass). Ver docs/design/design-system.md.
// Contrastes medidos contra surface (#FFFFFF) y background (#F2F4F7); todos los textos ≥ 4.5:1.
export const colors = {
  // Marca
  primary: '#003366', // Azul ITSUR — 12.6:1 sobre blanco
  primaryDark: '#00264D',
  primaryLight: '#1A4D80', // hover / pressed de botones primarios
  primaryTint: '#E6EDF5', // fondos seleccionados, chips activos suaves
  accent: '#F0A500', // Dorado: solo como relleno, con texto primary encima (6.1:1). Nunca como color de texto
  accentLight: '#FFF3CD',

  // Fondos y superficies (Flat)
  background: '#F2F4F7',
  backgroundAlt: '#E8ECF1',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F9FB',

  // Texto
  text: '#0F1B2D',
  textSecondary: '#4A5A70',
  textMuted: '#5C6B80', // antes #9AACBE (2.3:1, no cumplía AA)
  textOnDark: '#FFFFFF',
  placeholder: '#7D8CA1',

  // Semántica (fondo claro + texto oscuro del mismo tono)
  error: '#B83232',
  errorLight: '#FDF0F0',
  success: '#276749',
  successLight: '#EDF7F1',
  warning: '#975A16',
  warningLight: '#FFF8E6',
  info: '#2B6CB0',
  infoLight: '#EBF4FC',

  // Bordes
  border: '#DCE2E9', // separadores y tarjetas (decorativo)
  borderStrong: '#7D8CA1', // borde de inputs: 3.4:1, cumple WCAG 1.4.11
  borderFocus: '#003366',
  focusRing: 'rgba(0, 51, 102, 0.28)',

  inputBg: '#FFFFFF',
  tagBg: '#EEF2F6',
  overlay: 'rgba(15, 27, 45, 0.48)',
  cardShadow: '#0F1B2D',

  // Alias de compatibilidad
  secondary: '#F0A500',
};

/** Superficies de cristal (Glassmorphism). Solo para capas elevadas: barras flotantes, headers fijos, hojas y diálogos. */
export const glass = {
  light: {
    background: 'rgba(255, 255, 255, 0.62)',
    backgroundFallback: 'rgba(255, 255, 255, 0.94)', // Android y navegadores sin backdrop-filter
    border: 'rgba(15, 27, 45, 0.10)',
    blur: 18,
    tint: 'light' as const,
  },
  dark: {
    background: 'rgba(255, 255, 255, 0.10)',
    backgroundFallback: 'rgba(0, 38, 77, 0.94)',
    border: 'rgba(255, 255, 255, 0.20)',
    blur: 18,
    tint: 'dark' as const,
  },
};
