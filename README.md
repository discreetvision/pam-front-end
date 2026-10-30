# Uclik PAM frontend

React and Vite frontend for the Uclik PAM application. The project is in active development. The administrator sign-in and MFA flow uses the backend API; PAM feature pages currently show empty development states and do not contain seeded or example records.

## Run locally

Set `VITE_API_BASE_URL` to the backend origin if it is not `http://localhost:3000`, then run:

```sh
npm install
npm run dev
```

Create the initial administrator through the first-time setup flow. The backend owns authentication and MFA enrollment.

## Build

```sh
npm run build
```
