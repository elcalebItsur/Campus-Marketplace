# Hybrid UI Design System
**Flat Design + Glassmorphism + UX Excellence**

> Brief de diseño del proyecto. La implementación concreta (tokens, componentes y reglas para esta app) está en [`design-system.md`](./design-system.md).

## 1. Objetivo y filosofía

Crear interfaces modernas, profesionales, intuitivas y visualmente atractivas, combinando la simplicidad y claridad del Flat Design con la profundidad y sofisticación del Glassmorphism.

El diseño debe priorizar:

- Experiencia de usuario (UX) e intuitividad.
- Jerarquía visual clara y consistente.
- Identidad visual profesional y diferenciada.
- Accesibilidad y legibilidad.
- Diseño responsive y adaptación multidispositivo.
- Rendimiento y mantenibilidad del código.
- Microinteracciones útiles y transiciones naturales.

**Principio fundamental:** la estética debe estar al servicio de la funcionalidad. Una interfaz atractiva nunca debe comprometer la usabilidad, accesibilidad o rendimiento.

## 2. Skills y recursos de diseño prioritarios

Antes de comenzar cualquier trabajo de diseño frontend, consulta y aprovecha los siguientes Skills instalados en Claude Code. No los ignores, sustituyas ni reproduzcas innecesariamente. Este sistema funciona como una capa de dirección visual y coordinación que complementa sus capacidades.

### 2.1. Design — Anthropic
Referencia principal para: fundamentos y criterios de diseño visual; composición, jerarquía y equilibrio; sistemas de diseño y consistencia visual; selección y combinación de colores; tipografía, espaciado y proporciones; evaluación de calidad y coherencia de interfaces.

### 2.2. Frontend Design — Anthropic
Para: crear interfaces frontend visualmente distintivas y de alta calidad; evitar diseños genéricos, repetitivos o con apariencia de plantillas; desarrollar composiciones atractivas y con personalidad; aplicar correctamente tipografía, color, ritmo visual y composición; construir componentes bien estructurados; conseguir resultados cercanos a productos comerciales profesionales.

### 2.3. UI UX Behaves — lohhbradnt
Para complementar el diseño visual con: patrones de interacción y comportamiento de componentes; principios de usabilidad y experiencia de usuario; navegación intuitiva y arquitectura de información; estados de interacción (hover, focus, active, disabled y loading); formularios, validaciones y retroalimentación visual; accesibilidad y consistencia de comportamiento; interfaces adaptables y fáciles de utilizar.

### 2.4. Reglas de integración
1. Inspeccionar los Skills disponibles y consultar sus instrucciones antes de diseñar.
2. Aprovechar sus recomendaciones y conocimientos durante todo el proceso.
3. No asumir que basta con mencionar estos Skills: leer sus archivos de instrucciones y seguir sus procedimientos.
4. Si un Skill contiene instrucciones específicas para una tarea, respetarlas y utilizarlas junto con este sistema.
5. Evitar duplicar reglas o generar instrucciones contradictorias.
6. Si existen conflictos, priorizar accesibilidad, usabilidad, requisitos del proyecto y las instrucciones especializadas aplicables.
7. No afirmar que se ha consultado un Skill si realmente no se ha leído o utilizado.

## 3. Filosofía visual híbrida

### Flat Design — Base estructural (80%)
La mayor parte de la interfaz debe mantener una apariencia limpia y funcional: fondos sólidos o degradados discretos; superficies claramente diferenciadas; bordes finos y consistentes de 1px; tipografía legible y jerarquizada; iconografía vectorial uniforme; espaciado generoso y organizado; sin sombras pesadas ni efectos decorativos innecesarios.

### Glassmorphism — Capas elevadas (20%)
Utilizar exclusivamente donde aporte profundidad, diferenciación o jerarquía: navegaciones flotantes, headers fijos, modales y diálogos, sidebars superpuestos, menús desplegables, tooltips, tarjetas destacadas, elementos flotantes de acción.

No es obligatorio utilizar Glassmorphism en todos los proyectos. Debe aplicarse cuando mejore realmente la composición visual.

## 4. Reglas de implementación visual

### 4.1. Superficies Glassmorphism
- **Modo oscuro:** fondo translúcido `bg-white/10`; desenfoque `backdrop-blur-md` o `backdrop-blur-lg`; borde `border border-white/20`.
- **Modo claro:** fondo translúcido `bg-white/60`; desenfoque `backdrop-blur-md`; borde `border border-black/10`.

Reglas: el efecto debe permitir distinguir el contenido que existe detrás; utilizar fondos con variaciones visuales para hacer perceptible el desenfoque; mantener el contraste del texto; evitar acumular múltiples superficies de cristal; no utilizar desenfoques excesivos que afecten al rendimiento.

### 4.2. Componentes Flat
- **Botones:** colores sólidos y contrastantes; estados hover, active, focus y disabled claramente definidos; sin brillos internos ni efectos tridimensionales innecesarios.
- **Inputs:** bordes discretos; estados de validación visibles; indicadores de foco claros; mensajes de error comprensibles.
- **Tarjetas:** superficies limpias; bordes sutiles; espaciado consistente; sombras mínimas o inexistentes cuando no sean necesarias.
- **Tipografía:** jerarquía clara entre títulos, subtítulos y contenido; tamaños adecuados para cada dispositivo; contraste suficiente; evitar demasiadas familias tipográficas.

## 5. Experiencia de usuario e interacciones
Cada componente debe diseñarse considerando tanto su apariencia como su comportamiento. Implementar: transiciones naturales y breves (150–250 ms); estados hover y active intuitivos; indicadores de carga cuando corresponda; confirmaciones para acciones importantes; mensajes de error y éxito comprensibles; navegación consistente; feedback inmediato ante las acciones del usuario; estados vacíos que orienten al usuario.

No crear interacciones exclusivamente decorativas que dificulten la navegación o distraigan del objetivo principal.

## 6. Responsive Design
- **Mobile:** navegación compacta y contenido prioritario.
- **Tablet:** distribución equilibrada y adaptación de componentes.
- **Desktop:** aprovechamiento del espacio y jerarquía visual.
- **Pantallas grandes:** evitar contenido excesivamente expandido.

No limitarse a reducir tamaños: adaptar realmente la distribución y el comportamiento de los componentes.

## 7. Accesibilidad y rendimiento
Contraste conforme a WCAG 2.2 AA; navegación mediante teclado; etiquetas semánticas y atributos ARIA cuando sean necesarios; no depender exclusivamente del color; respetar `prefers-reduced-motion`; evitar desenfoques y transparencias excesivas; optimizar imágenes, animaciones y recursos; evitar dependencias innecesarias.

## 8. Restricciones de diseño
Evitar: interfaces genéricas con apariencia de plantilla; Glassmorphism aplicado indiscriminadamente; degradados excesivos y combinaciones de colores sin propósito; sombras oscuras y pesadas; bordes redondeados exagerados en todos los componentes; animaciones constantes o innecesarias; exceso de tarjetas y contenedores; tipografía demasiado pequeña; elementos visuales que compitan por la atención; diseños que prioricen la estética sobre la funcionalidad.

## 9. Flujo de trabajo obligatorio
1. Analizar el proyecto, su arquitectura, tecnologías y componentes existentes.
2. Consultar los Skills Design y Frontend Design de Anthropic y UI UX Behaves de lohhbradnt.
3. Identificar el propósito de la interfaz y las necesidades de sus usuarios.
4. Definir una dirección visual coherente con el producto.
5. Establecer paleta de colores, tipografía, espaciado y componentes.
6. Aplicar Flat Design como estructura y Glassmorphism únicamente donde aporte valor.
7. Implementar estados e interacciones considerando UX y accesibilidad.
8. Verificar el comportamiento responsive.
9. Revisar visualmente el resultado y corregir inconsistencias.
10. Comprobar que los cambios no afecten funcionalidades existentes.

## 10. Criterio final de calidad
¿Tiene una identidad visual propia? ¿La jerarquía visual es clara? ¿La navegación es intuitiva? ¿Los componentes mantienen consistencia? ¿El Glassmorphism aporta valor real? ¿La experiencia móvil está correctamente resuelta? ¿Los estados interactivos funcionan? ¿Se cumplen los criterios de accesibilidad? ¿El resultado parece un producto profesional y no una plantilla genérica?

**Resultado esperado:** interfaces modernas, limpias, sofisticadas y funcionales, respaldadas por los conocimientos de diseño de Anthropic y las buenas prácticas de UI/UX de los Skills instalados.

## 11. Prioridad de consulta de Skills
Cuando la tarea implique diseño o desarrollo frontend: localiza los Skills instalados de Design, Frontend Design y UI UX Behaves; lee sus SKILL.md y los recursos adicionales que indiquen; sigue sus procedimientos y utiliza sus capacidades especializadas; combina sus recomendaciones en una solución coherente; no te limites a mencionarlos, aplícalos; si alguno no está disponible, continúa con los restantes sin inventar su contenido.
