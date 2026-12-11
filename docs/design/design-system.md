# Sistema de diseño — Marketplace ITSUR

Implementación del brief [`hybrid-ui.md`](./hybrid-ui.md) para esta app (Expo / React Native + web). El código fuente de los tokens está en `src/theme/`.

## Dirección visual

**Producto:** un mercado entre estudiantes, docentes y personas invitadas de una misma escuela. La tarea principal es encontrar algo, ver cuánto cuesta y escribirle a quien lo vende.

**Principios**

1. **Institucional y sobrio.** El azul ITSUR (`#003366`) es la marca. Las superficies son planas, blancas sobre un fondo gris frío, y se separan con bordes de 1px, no con sombras.
2. **El dorado es dinero.** El dorado (`#F0A500`) solo aparece en lo que tiene que ver con precio y vender: la etiqueta de precio de cada producto y el botón "Vender". Es el único acento, y por eso funciona como señal. Siempre va con texto azul encima (6.1:1) y nunca como color de texto.
3. **El cristal solo flota.** Glassmorphism únicamente en capas que flotan sobre contenido que se mueve: la barra de pestañas en móvil, la barra de acción del producto y la hoja de filtros. Nunca en tarjetas ni en contenido normal.
4. **Una sola familia tipográfica.** Archivo (Omnibus-Type), una grotesca de señalética, en 5 pesos. Los títulos van en 800 con tracking ligeramente negativo y el texto en 400–500.

**Qué se descartó y por qué.** La versión anterior tenía el kit genérico de tarjetas: la misma sombra gris bajo cada tarjeta, un banner hero con degradado e ícono decorativo, etiquetas en MAYÚSCULAS sobre cada sección y una columna lateral que repetía datos de la lista ("Recién llegados", "8 productos activos"). Todo eso se quitó: la información ya estaba en la pantalla.

## Tokens

| Archivo | Contenido |
|---|---|
| `src/theme/colors.ts` | `colors` (marca, superficies, texto, semántica, bordes) y `glass` (claro/oscuro) |
| `src/theme/typography.ts` | escala de tamaños y presets (`screenTitle`, `body`, `price`…) con su `fontFamily` |
| `src/theme/fontFamilies.ts` | `fontFor(peso)`: familia de Archivo para un `fontWeight` |
| `src/theme/fonts.ts` | `useAppFonts()` (carga en `_layout.tsx`) y reexporta `fontFor` |
| `src/theme/tokens.ts` | `spacing`, `radius`, `motion`, `elevation`, `focusRing`, `layout` |

### Color

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `primary` | `#003366` | marca, botones primarios, títulos de marca | 12.6:1 sobre blanco |
| `accent` | `#F0A500` | **solo relleno**: precio y "Vender" | azul encima 6.1:1 |
| `background` | `#F2F4F7` | fondo de pantalla | — |
| `surface` | `#FFFFFF` | tarjetas, headers, formularios | — |
| `text` | `#0F1B2D` | texto principal | 16:1 |
| `textSecondary` | `#4A5A70` | texto de apoyo | ≥ 6.5:1 |
| `textMuted` | `#5C6B80` | metadatos (antes `#9AACBE`, 2.3:1) | ≥ 4.9:1 |
| `placeholder` | `#7D8CA1` | placeholders | 3.4:1 |
| `border` | `#DCE2E9` | separadores y tarjetas (decorativo) | — |
| `borderStrong` | `#7D8CA1` | borde de inputs y botón secundario | 3.4:1 (WCAG 1.4.11) |
| `error` / `success` / `warning` / `info` | tonos oscuros | texto semántico sobre su `*Light` | ≥ 4.5:1 |

`src/theme/__tests__/colors.test.ts` falla si un token de texto baja de 4.5:1 sobre `surface` o `background`.

### Tipografía

Archivo 400 / 500 / 600 / 700 / 800. **En nativo, cada peso es una familia distinta**, así que todo estilo de texto lleva `fontFamily: fontFor(peso)` junto a su `fontWeight` (o usa un preset de `typography`). Tamaño mínimo: 12 px (solo badges). Texto de lectura: 15–16 px. Inputs: 16 px, para que iOS no haga zoom.

### Espaciado y radios

- `spacing`: múltiplos de 4 (`xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 24`, `xxl 32`). El margen lateral de pantalla es `lg` (16).
- `radius` por jerarquía: `xs 6` (badges, etiqueta de precio), `sm 10` (inputs, botones), `md 14` (tarjetas), `lg 22` (hojas, barras flotantes), `pill` solo para chips.

### Elevación y cristal

- `elevation.flat`: borde de 1px `border`. Es la elevación por defecto.
- `elevation.floating`: una sombra amplia y suave, solo para capas glass.
- `GlassSurface` (`src/components/ui/GlassSurface.tsx`) usa la técnica de cada plataforma: `backdrop-filter` en web (con fondo casi opaco si el navegador no lo soporta), `BlurView` en iOS y fondo al 94 % en Android, donde el blur es costoso.

### Movimiento

150–250 ms (`motion`). Hover y pressed solo cambian color, sin escalas. `useReducedMotion()` desactiva las animaciones decorativas (entrada del detalle, pulso del skeleton).

## Componentes

| Componente | Estados | Notas |
|---|---|---|
| `AppButton` | default, hover, pressed, focus (anillo), disabled, loading (conserva el texto) | variantes `primary`, `secondary`, `ghost`, `danger`, `accent`; tamaños `md` (48) y `sm` (40) |
| `AppInput` | default, focus (borde azul + halo), error (borde + ícono + texto, anunciado), helper | `rightIconLabel` para el ícono de acción (p. ej. mostrar contraseña) |
| `ProductCard` | default, hover (borde), pressed, focus | etiqueta dorada de precio; `accessibilityLabel` con título, precio, categoría y vendedor |
| `GlassSurface` | — | solo capas flotantes |
| `SkeletonCard` | loading | sin animación con "reducir movimiento" |

### Behaves → componente (UI UX Behaves)

| Behave | Implementación |
|---|---|
| `page.loading` | `SkeletonCard` en grilla; `ActivityIndicator` con etiqueta en pantallas sin grilla |
| `page.empty` | ícono + título + siguiente paso ("Sé el primero en publicar algo") |
| `page.error` | `cloud-offline` + qué pasó + botón "Intentar de nuevo" |
| `field.invalid` | `AppInput error`: borde rojo, ícono y texto, en región viva |
| `field.focus` | borde `borderFocus` + halo `focusRing` |
| `action.processing` | `AppButton loading` (spinner + texto, `busy`) |
| `action.destructive` | `showConfirm` con verbo explícito ("Cerrar sesión", "Eliminar") |
| `feedback.transient` | `useToast()` |

## Plantillas de pantalla

- **Header de stack:** blanco, sin sombra, título en `text` 17/700, flecha en `primary`. Títulos en sentence case ("Mis publicaciones").
- **Pestañas (Android y web móvil):** barra flotante de cristal a 10 px del borde. Las pantallas de pestaña dejan `useTabBarSpace()` de espacio al final del scroll. En iOS se usa la barra nativa y en escritorio la barra lateral.
- **Acción principal en móvil:** si la acción principal de una pantalla quedaría bajo el pliegue, va en una barra fija de cristal (ver detalle de producto).
- **Ancho máximo:** `layout.maxContentWidth` (1200) para listas y `maxFormWidth` (560) para formularios y hojas.

## Texto

Sentence case en títulos, botones y etiquetas; sin punto final. Los botones son verbo + objeto ("Escribir al vendedor", "Quitar filtros"). Sin MAYÚSCULAS decorativas ni emojis en la interfaz. Se usa un mismo término en toda la app: la pestaña y su header dicen "Chats".

## Revisión

```bash
npm run emulators        # terminal 1
npm run seed:emulators   # terminal 2, datos de ejemplo
npm run web:emulators    # app conectada a los emuladores
```

Cuentas de ejemplo en `scripts/seed-emulators.js` (contraseña `demo1234`). Antes de dar una pantalla por terminada:

- revisarla a 390 px y a 1280 px;
- recorrerla con teclado (Tab, foco visible);
- pasar axe sin hallazgos "serious" ni "critical".
