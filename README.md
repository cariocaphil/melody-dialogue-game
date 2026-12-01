# Melodic Dialogue

Melodic Dialogue is an interactive educational music game in which the computer generates an aleatoric melodic phrase and the player composes its continuation. Over time, the player will be able to listen to, visualize, and experiment with the resulting composition.

## Technology Stack

- **React** & **TypeScript** (strict mode)
- **Vite** for development and production bundling
- **pnpm** as the package manager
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
