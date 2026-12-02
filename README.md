# Burger Shop

A legacy static storefront demonstration using HTML, CSS and client-side JavaScript. It includes a menu, cart, gallery, offers and informational pages. The original cart can open a WhatsApp handoff; the local server does not process orders, payments or messages.

## Local preview

Use Node.js 20 or later:

```sh
npm start
```

Or run `node server.js` directly. Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Set `PORT` in your environment to select a different local port.

The static preview uses only Node's built-in modules. It serves the known storefront pages, styles, scripts and images from the repository root, and binds only to the loopback interface. The old server pointed at a missing `public/` directory. No npm dependency installation is needed for the preview; some original pages can still reference external browser resources.

## Verification

```sh
npm test
npm run check
```

The December 2026 maintenance update was prepared with AI assistance. It corrects the local preview, removes unused runtime dependency declarations, and adds offline checks for public routes, content types, missing files and method handling. All eight server-handler tests and the server syntax check passed locally on Node.js 22.20.0. Existing history and storefront content are preserved. The original tracked `node_modules/` directory has not been removed; it is not served by the new preview. A browser interaction test, live HTTP listener test and external handoff verification are still pending. This is not a production e-commerce deployment.
