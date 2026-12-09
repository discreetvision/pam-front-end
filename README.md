# Uclik PAM frontend

React and Vite frontend for the Uclik PAM application. The project is in active development. The administrator sign-in and MFA flow uses the backend API; PAM feature pages currently show empty development states and do not contain seeded or example records.

## Run locally

Vite reads the local API origin from `.env.development`. Override `VITE_API_BASE_URL` in `.env.development.local` for a different backend. The backend's `CORS_ORIGIN` must allow the frontend origin.

```sh
npm install
npm run dev
```

Create the initial administrator through the first-time setup flow. The backend owns authentication and MFA enrollment.

## Source layout

| Directory | Responsibility |
| --- | --- |
| `src/app/` | React entry point, application shell, shared routing, and global styles |
| `src/features/` | Product workflows such as accounts, user management, connections, sessions, reporting, and the role-specific workspaces |
| `src/shared/` | Reusable UI, API transport, environment configuration, hooks, assets, and utilities |
| `test/` | Routing and request regression tests |
| `scripts/` | Local environment and browser verification scripts |

Keep feature-specific components, API calls, and styles in their owning feature. Put modules used across multiple workflows in `shared/` when they have no feature-specific dependencies.

Run the frontend tests with `npm test`.

## Build

Production builds use the frontend's origin for API requests by default. Set `VITE_API_BASE_URL` before building when deploying the API on a separate origin.

```sh
npm run build
```
