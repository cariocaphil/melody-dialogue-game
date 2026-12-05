# Melodic Dialogue

Melodic Dialogue is an interactive educational music game in which the computer generates an aleatoric melodic phrase and the player composes its continuation. Over time, the player will be able to listen to, visualize, and experiment with the resulting composition.

## Technology Stack

- **React** & **TypeScript** (strict mode)
- **Vite** for development and production bundling
- **pnpm** as the package manager
- **i18next** & **react-i18next** for internationalization
- **Oxlint** for linting
- **Vitest**, **React Testing Library**, and **happy-dom** for testing
- **Plain CSS** with custom properties, light/dark mode, and reduced-motion support

## Local Setup

Ensure you have [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/) installed, then install dependencies:

```bash
pnpm install
```

## Development Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the local Vite development server |
| `pnpm build` | Type-check and build the production bundle |
| `pnpm preview` | Preview the production build locally |
| `pnpm lint` | Run Oxlint across the project |
| `pnpm type-check` | Run TypeScript type checking without emitting files |
| `pnpm test` | Run the Vitest test suite once |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm test:coverage` | Run the test suite with V8 coverage reporting |

## Internationalization

UI copy is managed with `i18next` and `react-i18next`. Initialization lives in `src/i18n/index.ts`, and English resources are in `src/i18n/locales/en/translation.json`. English is the default and fallback language. There is no language selector or automatic detection yet.

To add another language:

1. Create `src/i18n/locales/<code>/translation.json` (copy the English file and translate the values).
2. Import the new resource in `src/i18n/index.ts` and register it under `resources`.
3. Set `lng` to the new language code when you introduce language switching.
