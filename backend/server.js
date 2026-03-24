"use strict";

try {
  require("./dist/server.js");
} catch (_error) {
  console.error(
    "Cannot find dist/server.js. Run `npm run build` (or `npm run dev`) in leetrev_backend first."
  );
  process.exit(1);
}

