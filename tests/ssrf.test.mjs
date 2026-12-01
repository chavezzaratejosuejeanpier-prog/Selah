// Fase 12.1 · SSRF en el cliente HTTP compartido (lib/providers.mjs#pedir), solo con servidores locales temporales.
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { pedir } from "../lib/providers.mjs";

test("pedir: sigue redirecciones del mismo origen, bloquea las de otro origen y las respuestas enormes", async (t) => {
  const golpes = [];
  const srv = http.createServer((req, res) => {
    golpes.push(`${req.headers.host}${req.url}`);
    if (req.url === "/mismo") return res.writeHead(302, { Location: "/final" }).end();
    if (req.url === "/fuera") return res.writeHead(302, { Location: `http://localhost:${srv.address().port}/interno` }).end();
    if (req.url === "/bucle") return res.writeHead(302, { Location: "/bucle" }).end();
    if (req.url === "/enorme") return res.writeHead(200, { "Content-Length": String(6 * 1024 * 1024) }).end();
    res.writeHead(200, { "Content-Type": "application/json" }).end('{"ok":true}');
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  t.after(() => srv.close());
  const base = `http://127.0.0.1:${srv.address().port}`;

  assert.deepEqual(await (await pedir(`${base}/mismo`)).json(), { ok: true });
  await assert.rejects(pedir(`${base}/fuera`), /Redirección bloqueada/);
  assert.ok(!golpes.some((g) => g.endsWith("/interno")), "el destino de otro origen nunca recibe la petición");
  await assert.rejects(pedir(`${base}/bucle`), /Redirección bloqueada/);
  await assert.rejects(pedir(`${base}/enorme`), /demasiado grande/);
  await assert.rejects(pedir(`${base}/lento`, {}, 1).catch((e) => { throw e; }), /abort|timeout/i);
});
