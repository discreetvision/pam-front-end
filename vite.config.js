import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { isSafeAppPath } from "./src/app/routing/appPath.mjs"

function guardRequestPath(server) {
  server.middlewares.use((req, res, next) => {
    const path = req.url?.split("?", 1)[0];
    if (path && !path.includes("#") && isSafeAppPath(path)) return next();

    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      success: false,
      code: "INVALID_REQUEST_PATH",
      message: "Invalid request path.",
    }));
  });
}

export default defineConfig({
  plugins: [
    {
      name: "pam-request-path",
      configureServer: guardRequestPath,
      configurePreviewServer: guardRequestPath,
    },
    react(),
    tailwindcss(),
  ],
});
