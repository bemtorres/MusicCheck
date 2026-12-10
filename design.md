# MusicCheck — Design system

Sistema visual base para la aplicación de escritorio y su cliente LAN. La interfaz debe sentirse como una consola de estudio: precisa, oscura, cálida y operativa.

## Genre

Atmospheric workbench · studio catalogue · tactile technical

## Macrostructure family

- App pages: Workbench — navegación lateral, catálogo central, inspector contextual y reproductor persistente.
- LAN client: Live control surface — estado de reproducción arriba, cola al centro y controles accesibles abajo.
- Content surfaces: Dense catalogue — filas compactas, reglas finas, metadata monoespaciada y estados cromáticos.

## Theme

- `--color-paper`: `oklch(11% 0.018 65)`
- `--color-paper-2`: `oklch(15% 0.025 55)`
- `--color-ink`: `oklch(96% 0.025 75)`
- `--color-ink-2`: `oklch(79% 0.035 65)`
- `--color-rule`: `oklch(30% 0.035 55)`
- `--color-accent`: `oklch(76% 0.18 67)`
- `--color-accent-hot`: `oklch(66% 0.22 35)`
- `--color-accent-red`: `oklch(62% 0.22 25)`
- `--color-focus`: `oklch(82% 0.15 75)`

The brand signal is a warm waveform moving from red to orange to yellow. It is used sparingly for active states, the logo mark, progress and primary actions. Surfaces stay graphite; the accent is never used as a full-page flood.

## Typography

- Display: `Segoe UI Variable Display`, 650, roman.
- Body: `Segoe UI Variable Text`, 400–600.
- Mono: `Cascadia Mono`, 400–600 for paths, timecodes and technical metadata.
- Display tracking: tight (`-0.025em`).
- Labels: uppercase, compact, `0.14em` tracking.

## Spacing

4-point scale: `--space-1: 0.25rem`, `--space-2: 0.5rem`, `--space-3: 0.75rem`, `--space-4: 1rem`, `--space-6: 1.5rem`, `--space-8: 2rem`, `--space-12: 3rem`.

## Components

- App shell: 52px brand bar, 272px navigation rail, flexible catalogue, 400px inspector.
- Surfaces: 1px warm graphite rules, 10–12px radius, low shadow, no glass blur as the default.
- Primary action: warm amber fill with dark ink text; hover lifts contrast, not scale.
- Secondary action: transparent graphite surface with a warm rule on hover.
- Status: approved = green, pending = amber, needs work = orange, rejected = rose.
- Logo: rounded square mark with a red–orange–yellow waveform and ivory outline, paired with `MusicCheck` wordmark and `CATALOG · MANAGE · STUDIO` descriptor.

## Motion

- Reveal: short opacity + 4–6px translate only.
- Easing: `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`.
- Reduced motion: opacity-only, no continuous glow.
- The waveform may breathe subtly, but content must remain calm while reviewing audio.

## What must remain consistent

- Warm flame accent and ivory text hierarchy.
- Three-panel workbench structure.
- Dense catalogue rows and technical metadata.
- Logo and descriptor in the top-left brand rail.
- Local-first tone: no invented metrics, no marketing claims inside the product UI.

## Reference DNA

Extracted from the user-attached MusicCheck references. The build uses the structural DNA — studio warmth, black/graphite surfaces, ivory wordmark, flame waveform and editorial product framing — without copying the photographic compositions.
