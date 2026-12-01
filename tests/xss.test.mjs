// Fase 12.1 · XSS: escape y URLs externas con contenido sintético controlado.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { esc, urlExterna } from "../public/js/core.js";

test("esc neutraliza etiquetas y rompe atributos", () => {
  assert.equal(esc(`<img src=x onerror="alert(1)">`), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.ok(!esc(`' onmouseover='x`).includes("'"), "comilla simple escapada");
  assert.ok(!esc(`"><script>`).includes("<"));
});

test("urlExterna solo deja pasar http(s)", () => {
  for (const mala of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,<script>", "vbscript:x", "file:///C:/x", "", null, "/relativa"]) {
    assert.equal(urlExterna(mala), "", String(mala));
  }
  assert.equal(urlExterna("https://earthquake.usgs.gov/x?a=1"), "https://earthquake.usgs.gov/x?a=1");
  assert.equal(urlExterna("http://ejemplo.invalid/"), "http://ejemplo.invalid/");
});

test("las URLs de datos externos o del usuario pasan por urlExterna antes de href/window.open", () => {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/js");
  const leer = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
  assert.match(leer("views/territorio.js"), /href="\$\{esc\(urlExterna\(s\.url\)/);
  assert.match(leer("views/actualidad.js"), /urlExterna\(items\[/);
  assert.match(leer("app.js"), /window\.open\(urlExterna\(r\.enlace\)/);
});
