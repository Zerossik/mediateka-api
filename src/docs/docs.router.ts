import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import express, { Router } from "express";

// Swagger UI's own files are served under /docs-assets, outside /docs, so
// that every other path under /docs stays a 404.
export const DOCS_ASSETS_PATH = "/docs-assets";

const indexHtml = fileURLToPath(new URL("index.html", import.meta.url));
const openApiYaml = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);
const swaggerUiDir = dirname(
  fileURLToPath(import.meta.resolve("swagger-ui-dist/package.json")),
);

export const docsRouter = Router();

// Matches both /docs and /docs/: routing is not strict.
docsRouter.get("/docs", (_req, res) => {
  res.sendFile(indexHtml);
});

docsRouter.get("/docs/openapi.yaml", (_req, res) => {
  res.type("application/yaml").sendFile(openApiYaml);
});

docsRouter.use(
  DOCS_ASSETS_PATH,
  express.static(swaggerUiDir, { index: false, redirect: false }),
);
