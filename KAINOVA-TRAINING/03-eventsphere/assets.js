const fs = require("node:fs");
fs.mkdirSync("public/vendor", { recursive: true });
for (const name of ["qr-scanner.min.js", "qr-scanner-worker.min.js"])
  fs.copyFileSync("node_modules/qr-scanner/" + name, "public/vendor/" + name);
fs.copyFileSync(
  "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  "public/vendor/manrope.woff2",
);
