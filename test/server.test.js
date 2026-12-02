const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createHandler, publicRoute } = require("../server.js");

async function fixture(t) {
  const parent = await fs.realpath(os.tmpdir());
  const root = await fs.mkdtemp(path.join(parent, "burger-preview-"));
  t.after(async () => {
    const actual = await fs.realpath(root);
    if (path.dirname(actual) === parent && path.basename(actual).startsWith("burger-preview-")) {
      await fs.rm(actual, { recursive: true, force: true });
    }
  });
  await fs.writeFile(path.join(root, "index.html"), "<h1>Local demo</h1>");
  await fs.writeFile(path.join(root, "styles.css"), "body { color: black; }");
  await fs.writeFile(path.join(root, "package.json"), '{"private":true}');
  await fs.mkdir(path.join(root, "images"));
  await fs.writeFile(path.join(root, "images", "Demo image.png"), Buffer.from([1, 2, 3]));
  return createHandler(root);
}

async function request(handler, method, url) {
  const response = {
    status: null, headers: {}, body: undefined,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; },
  };
  await handler({ method, url }, response);
  return response;
}

test("the root and existing storefront pages map to public assets", () => {
  assert.deepEqual(publicRoute("/"), { relative: "index.html", scope: "root" });
  for (const file of ["cart.html", "contact.html", "gallery.html", "offer.html",
    "privacy.html", "terms.html", "styles.css", "cartstyle.css", "app.js", "cart.js"]) {
    assert.deepEqual(publicRoute("/" + file), { relative: file, scope: "root" });
  }
});

test("image paths with encoded spaces are accepted", () => {
  assert.deepEqual(publicRoute("/images/Demo%20image.png?preview=1"), {
    relative: "images/Demo image.png", scope: "images",
  });
});

test("source, dependency, and configuration files are not public routes", () => {
  for (const unwanted of ["/server.js", "/package.json", "/package-lock.json", "/node_modules/",
    "/.env", "/images/.DS_Store", "/images/"]) {
    assert.equal(publicRoute(unwanted), null);
  }
});

test("GET serves the local homepage with the correct MIME type", async (t) => {
  const handler = await fixture(t);
  const response = await request(handler, "GET", "/");
  assert.equal(response.status, 200);
  assert.equal(response.headers["Content-Type"], "text/html; charset=utf-8");
  assert.equal(response.body.toString(), "<h1>Local demo</h1>");
});

test("HEAD supplies metadata without returning a response body", async (t) => {
  const handler = await fixture(t);
  const response = await request(handler, "HEAD", "/styles.css");
  assert.equal(response.status, 200);
  assert.equal(response.headers["Content-Type"], "text/css; charset=utf-8");
  assert.equal(response.headers["Content-Length"], Buffer.byteLength("body { color: black; }"));
  assert.equal(response.body, undefined);
});

test("the known image route returns image data", async (t) => {
  const handler = await fixture(t);
  const response = await request(handler, "GET", "/images/Demo%20image.png");
  assert.equal(response.status, 200);
  assert.equal(response.headers["Content-Type"], "image/png");
  assert.deepEqual(response.body, Buffer.from([1, 2, 3]));
});

test("missing assets and non-public files return a generic 404", async (t) => {
  const handler = await fixture(t);
  for (const url of ["/images/missing.png", "/package.json", "/unknown.html"]) {
    const response = await request(handler, "GET", url);
    assert.equal(response.status, 404);
    assert.equal(response.body.toString(), "Not found.");
  }
});

test("methods other than GET and HEAD are rejected", async (t) => {
  const handler = await fixture(t);
  const response = await request(handler, "POST", "/");
  assert.equal(response.status, 405);
  assert.equal(response.headers.Allow, "GET, HEAD");
});
