/** Minimal static file server for local development and end-to-end tests. */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const port = Number(process.env.PORT ?? 8000);

/** @type {Record<string, string>} */
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

/**
 * Maps a request path to a file inside the repository, or null if it escapes it.
 * @param {string} urlPath
 */
function resolveFile(urlPath) {
  const relativePath = normalize(decodeURIComponent(urlPath)).replace(
    /^[/\\]+/,
    "",
  );
  const filePath = join(root, relativePath || "index.html");
  return filePath === root || filePath.startsWith(root + sep) ? filePath : null;
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  /** @type {string | null} */
  let filePath = null;
  try {
    filePath = resolveFile(url.pathname);
    if (filePath && (await stat(filePath)).isDirectory())
      filePath = join(filePath, "index.html");
    if (!filePath || !(await stat(filePath)).isFile())
      throw new Error("not a file");
  } catch {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, {
    "content-type":
      contentTypes[extname(filePath)] ?? "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
});

server.listen(port, () =>
  console.log(`Escale served at http://localhost:${port}`),
);
