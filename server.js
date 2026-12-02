// Local static preview for the legacy storefront. No external runtime modules.
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs/promises");

const ROOT_FILES = new Set([
  "index.html", "cart.html", "contact.html", "gallery.html",
  "offer.html", "privacy.html", "terms.html",
  "styles.css", "cartstyle.css", "app.js", "cart.js",
]);
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico"]);

function publicRoute(target) {
  if (typeof target !== "string" || !target.startsWith("/") || target.startsWith("//")) {
    return null;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(target.split("?")[0]);
  } catch {
    return null;
  }
  if (/[\x00-\x1f\x7f\\]/.test(pathname)) return null;
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  if (ROOT_FILES.has(relative)) return { relative, scope: "root" };
  const parts = relative.split("/");
  if (
    parts[0] !== "images" || parts.length < 2 ||
    parts.slice(1).some((part) => !part || part.startsWith(".")) ||
    !IMAGE_EXTENSIONS.has(path.extname(relative).toLowerCase())
  ) {
    return null;
  }
  return { relative, scope: "images" };
}

function isWithin(parent, child) {
  const relative = path.relative(parent, child);
  return relative !== "" && relative !== ".." &&
    !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

async function findPublicFile(root, route) {
  const realRoot = await fs.realpath(root);
  const candidate = path.resolve(realRoot, ...route.relative.split("/"));
  const realFile = await fs.realpath(candidate);
  if (route.scope === "root") {
    // The known root file must not resolve to a different file.
    if (path.relative(candidate, realFile) !== "") return null;
  } else {
    const expectedBase = path.join(realRoot, "images");
    const realBase = await fs.realpath(expectedBase);
    if (path.relative(expectedBase, realBase) !== "" || !isWithin(realBase, realFile)) {
      return null;
    }
  }
  const info = await fs.stat(realFile);
  if (!info.isFile()) return null;
  return { file: realFile, size: info.size, type: MIME_TYPES[path.extname(route.relative).toLowerCase()] };
}

function replyText(res, status, message, head = false, extra = {}) {
  const body = Buffer.from(message, "utf8");
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": body.length,
    "X-Content-Type-Options": "nosniff",
    ...extra,
  });
  res.end(head ? undefined : body);
}

function createHandler(root = __dirname) {
  return async (req, res) => {
    const head = req.method === "HEAD";
    if (req.method !== "GET" && !head) {
      replyText(res, 405, "Method not allowed.", false, { Allow: "GET, HEAD" });
      return;
    }
    const route = publicRoute(req.url);
    if (!route) {
      replyText(res, 404, "Not found.", head);
      return;
    }
    try {
      const asset = await findPublicFile(root, route);
      if (!asset) {
        replyText(res, 404, "Not found.", head);
        return;
      }
      const body = head ? undefined : await fs.readFile(asset.file);
      res.writeHead(200, {
        "Content-Type": asset.type,
        "Content-Length": head ? asset.size : body.length,
        "X-Content-Type-Options": "nosniff",
      });
      res.end(body);
    } catch (error) {
      const missing = ["ENOENT", "ENOTDIR", "EACCES", "EPERM"].includes(error.code);
      replyText(res, missing ? 404 : 500, missing ? "Not found." : "Unable to serve the file.", head);
    }
  };
}

function start() {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  const handler = createHandler();
  const server = http.createServer((req, res) => {
    handler(req, res).catch(() => {
      if (!res.headersSent) replyText(res, 500, "Unable to serve the file.");
      else res.end();
    });
  });
  server.listen(port, "127.0.0.1", () => {
    console.log("Local storefront preview: http://127.0.0.1:" + port);
  });
  return server;
}

module.exports = { createHandler, publicRoute };
if (require.main === module) start();
