import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateContent } from "./validate-content.js";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const contentPath = path.join(projectRoot, "src/content.json");
const publicRoot = path.join(projectRoot, "public");
const uploadsRoot = path.join(publicRoot, "content/uploads");
const contentLimit = 2 * 1024 * 1024;
const imageLimit = 10 * 1024 * 1024;

export const loadContent = async () =>
  JSON.parse(await readFile(contentPath, "utf8"));

const send = (response, status, payload) => {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  response.end(JSON.stringify(payload));
};

const sameOrigin = (request) => {
  const origin = request.headers.origin;
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return url.protocol === "http:" && url.host === request.headers.host;
  } catch {
    return false;
  }
};

const readBody = (request, limit) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let exceeded = false;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit && !exceeded) {
        exceeded = true;
        reject(new Error("REQUEST_TOO_LARGE"));
        return;
      }
      if (!exceeded) chunks.push(chunk);
    });
    request.on("end", () => {
      if (!exceeded) resolve(Buffer.concat(chunks));
    });
    request.on("error", reject);
  });

const isWebp = (buffer) =>
  buffer.length >= 12 &&
  buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
  buffer.subarray(8, 12).toString("ascii") === "WEBP";

const safeBaseName = (value) => {
  const base = path.basename(value || "image", path.extname(value || ""));
  return (
    base
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 48) || "image"
  );
};

const saveContent = async (content) => {
  const temporary = `${contentPath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(content, null, 2)}\n`, "utf8");
  await rename(temporary, contentPath);
};

const handleContent = async (request, response) => {
  if (request.method === "GET") {
    send(response, 200, { content: await loadContent() });
    return;
  }
  if (request.method !== "PUT") {
    send(response, 405, { error: "Method not allowed" });
    return;
  }
  if (!sameOrigin(request)) {
    send(response, 403, { error: "Local same-origin requests only" });
    return;
  }
  const body = await readBody(request, contentLimit);
  const payload = JSON.parse(body.toString("utf8"));
  const errors = validateContent(payload?.content, publicRoot);
  if (errors.length) {
    send(response, 422, { error: "Content validation failed", errors });
    return;
  }
  await saveContent(payload.content);
  send(response, 200, { ok: true });
};

const handleAsset = async (request, response, url) => {
  if (request.method !== "POST") {
    send(response, 405, { error: "Method not allowed" });
    return;
  }
  if (!sameOrigin(request)) {
    send(response, 403, { error: "Local same-origin requests only" });
    return;
  }
  if (request.headers["content-type"] !== "image/webp") {
    send(response, 415, { error: "Only image/webp uploads are accepted" });
    return;
  }
  const image = await readBody(request, imageLimit);
  if (!isWebp(image)) {
    send(response, 415, { error: "Invalid WebP image" });
    return;
  }
  const name = `${safeBaseName(url.searchParams.get("name"))}-${randomBytes(4).toString("hex")}.webp`;
  const destination = path.resolve(uploadsRoot, name);
  if (!destination.startsWith(`${path.resolve(uploadsRoot)}${path.sep}`)) {
    send(response, 400, { error: "Invalid upload path" });
    return;
  }
  await mkdir(uploadsRoot, { recursive: true });
  await writeFile(destination, image, { flag: "wx" });
  send(response, 201, { path: `content/uploads/${name}` });
};

export const adminServerPlugin = () => ({
  name: "local-admin-server",
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      const host = request.headers.host || "";
      const url = new URL(request.url || "/", `http://${host || "localhost"}`);
      if (!["/__admin/content", "/__admin/assets"].includes(url.pathname)) {
        next();
        return;
      }
      try {
        if (url.pathname === "/__admin/content") {
          await handleContent(request, response);
          return;
        }
        await handleAsset(request, response, url);
      } catch (error) {
        const tooLarge = error.message === "REQUEST_TOO_LARGE";
        send(response, tooLarge ? 413 : 500, {
          error: tooLarge ? "Request is too large" : "Local admin request failed",
        });
      }
    });
  },
});
