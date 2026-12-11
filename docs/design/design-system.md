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
- Hojas y diálogos sobre el fondo oscurecido (`colors.overlay`) usan `GlassSurface opaque`: el cristal al 62 % sobre un fondo oscuro se ve gris y baja el contraste del texto.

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
| `FloatingTabBar` | default, activo (fondo `primaryTint`), hover, pressed, focus, badge | la misma barra en iOS, Android, Expo Go, navegador y PWA; `role=tab` con "N sin leer" en la etiqueta; se oculta con el teclado abierto |
| `ProductForm` | por campo: focus, error al salir del campo; resumen de errores al enviar; error del servidor conserva lo escrito | compartido por Publicar y Editar; validación pura en `utils/productForm.ts` (con pruebas) |
| `SegmentedControl` | default, hover, seleccionado, focus | pestañas cortas dentro de una pantalla (`role=tab`); `stretch` en móvil |
| `EmptyState` | neutral, error | qué pasa, por qué y la siguiente acción |
| `AuthShell` (+ `AuthError`, `AuthLink`) | — | estructura de login, registro, registro con invitación y acceso de administración: marca, tarjeta plana, nota al pie, "Volver" opcional |
| `useGoogleSignIn` | disponible, no disponible (Expo Go o sin client ID), ocupado, error | popup de Firebase en web; `expo-auth-session` en nativo; `unavailableReason` para explicar por qué no aparece el botón |
| `ReviewModal` | estrellas como `radiogroup`, comentario opcional, error al enviar conserva lo escrito | hoja `GlassSurface opaque` |

### Behaves → componente (UI UX Behaves)

| Behave | Implementación |
|---|---|
| `page.loading` | `SkeletonCard` en grilla; `ActivityIndicator` con etiqueta en pantallas sin grilla |
| `page.empty` | ícono + título + siguiente paso ("Sé el primero en publicar algo") |
| `page.error` | `cloud-offline` + qué pasó + botón "Intentar de nuevo" |
| `field.invalid` | `AppInput error`: borde rojo, ícono y texto, en región viva; se valida al salir del campo y al enviar, y mientras escribe solo se quita |
| `form.errorSummary` | `ProductForm`: resumen arriba con enlaces que llevan al campo |
| `form.submitFailed` | banner con la causa, "Tus datos siguen aquí" y botón "Intentar de nuevo" |
| `form.dirtyGuard` | Editar publicación pregunta "¿Descartar cambios?" al salir sin guardar |
| `field.focus` | borde `borderFocus` + halo `focusRing` |
| `action.processing` | `AppButton loading` (spinner + texto, `busy`) |
| `action.destructive` | `showConfirm` con verbo explícito ("Cerrar sesión", "Eliminar") |
| `feedback.transient` | `useToast()` (éxito de guardar, vender, reportar, calificar; errores de acciones sin formulario) |
| `dialog.open` | `Modal` + hoja `GlassSurface opaque`; en web el `Modal` recibe `aria-label` con el título (si no, el diálogo queda sin nombre); el fondo cierra pero no es focuseable; Escape cierra |
| `choice.single` | `accessibilityRole="radio"` + `aria-checked` explícito dentro de un `radiogroup` con nombre (categorías, condición, motivo de reporte, estrellas) |
| `list.unread` | negritas + contador + "N sin leer" en la etiqueta; solo quien recibe limpia el contador |

## Plantillas de pantalla

- **Header de stack:** blanco, sin sombra, título en `text` 17/700, flecha en `primary`. Títulos en sentence case ("Mis publicaciones").
- **Pestañas (iOS, Android, Expo Go, navegador móvil y PWA):** una sola barra flotante de cristal (`components/navigation/FloatingTabBar`), 8 px por encima del indicador de inicio o la barra de gestos (12 px si no hay), respetando los insets laterales y con ancho máximo de 520 en tablet. Las pantallas de pestaña dejan `useTabBarSpace()` al final del scroll. En escritorio (web > 800 px) la navegación es la barra lateral. Ya no se usa `NativeTabs` (experimental y distinto en cada plataforma).
- **Pantallas de pila:** dejan `useBottomSpace()` al final del scroll para no quedar bajo el indicador de inicio (Android edge-to-edge, iPhone, PWA).
- **Áreas seguras:** se usan siempre los insets reales de `react-native-safe-area-context` (en web salen de `env(safe-area-inset-*)` gracias a `viewport-fit=cover`). La barra de estado es oscura sobre blanco en todas las plataformas: `StatusBar style="dark"`, `theme-color` blanco y, en la PWA de iOS, `apple-mobile-web-app-status-bar-style: default` (el sistema dibuja la barra y el contenido empieza debajo, nada queda tapado por la isla dinámica). Por eso los encabezados son blancos, incluida la cabecera de Inicio. No se fuerzan valores fijos (antes 59/34 px).
- **Acción principal en móvil:** si la acción principal de una pantalla quedaría bajo el pliegue, va en una barra fija de cristal (ver detalle de producto).
- **Acceso (sin sesión):** `AuthShell`; validación al salir del campo, resumen arriba al enviar y foco en el primer campo con error.
- **Detalle con acciones de dueño:** acción principal en `primary`, editar en `secondary` y eliminar en `danger`, con confirmación que nombra lo que se pierde.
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
