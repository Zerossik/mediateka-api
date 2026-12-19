import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app.ts";

describe("GET /docs", () => {
  it.each(["/docs", "/docs/"])(
    "serves the Swagger UI page at %s",
    async (path) => {
      const res = await request(app).get(path);

      expect(res.status).toBe(200);
      expect(res.type).toBe("text/html");
      expect(res.text).toContain('url: "/docs/openapi.yaml"');
    },
  );
});

describe("GET /docs/openapi.yaml", () => {
  it("serves the raw OpenAPI spec", async () => {
    const res = await request(app).get("/docs/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.type).toBe("application/yaml");
    expect(res.text).toMatch(/^openapi: 3\.1\.0$/m);
  });
});

describe("Swagger UI assets", () => {
  it("serves them under /docs-assets", async () => {
    const res = await request(app).get("/docs-assets/swagger-ui-bundle.js");

    expect(res.status).toBe(200);
  });
});

describe("other /docs routes", () => {
  it.each([
    ["GET", "/docs/unknown"],
    ["GET", "/docs/swagger-ui-bundle.js"],
    ["POST", "/docs"],
    ["POST", "/docs/"],
    ["PUT", "/docs/openapi.yaml"],
    ["GET", "/docs-assets/"],
  ])("%s %s returns 404", async (method, path) => {
    const res =
      await request(app)[method.toLowerCase() as "get" | "post" | "put"](path);

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Route not found" });
  });
});
