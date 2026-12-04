import test from "node:test";
import assert from "node:assert/strict";
import {
  validarNombre, limpiarTexto, hashPin, verificarPin, Limitador
} from "../lib/security.mjs";
import { normalizarClave } from "../lib/db.mjs";
import { analizarPlagio } from "../lib/plagio.mjs";
import { generarDocumento } from "../lib/automation.mjs";
import { extraerRecuerdo, claveDe, formatearMemoria } from "../lib/memory.mjs";
import { detectarIntento, ejecutarIntento } from "../lib/intents.mjs";
import { ACCIONES } from "../lib/scheduler.mjs";
import { construirSistema } from "../lib/providers.mjs";
import { cifrarRespaldo, descifrarRespaldo, validarPassphrase } from "../lib/backup.mjs";
import { validarRespaldo } from "../lib/restore.mjs";
import { listarFuentes, resumenFuentes } from "../lib/fuentes.mjs";
import { calcularEspera } from "../supervisor.mjs";
import { buscarUniversal } from "../lib/universal.mjs";
import { puedeInvitado, sesionInactiva } from "../lib/permisos.mjs";
import { calcularSiguiente, tarjetasPendientes, esDominada } from "../lib/repaso.mjs";
import { esAntigua, validarEntrada } from "../lib/biblioteca.mjs";

test("validarNombre acepta nombres reales y rechaza genéricos", () => {
  assert.equal(validarNombre("Ana Torres").valor, "Ana Torres");
  assert.equal(validarNombre("Usuario").ok, false);
  assert.equal(validarNombre("Ana 2").ok, false);
});

test("PIN con scrypt se verifica y rechaza uno incorrecto", () => {
  const guardado = hashPin("1234");
  assert.match(guardado, /^scrypt\$/);
  assert.equal(verificarPin("1234", guardado), true);
  assert.equal(verificarPin("9999", guardado), false);
});

test("Limitador respeta el máximo y puede reiniciarse", () => {
  const l = new Limitador({ ventanaMs: 60_000, maximo: 2 });
  assert.equal(l.permitir("a"), true);
  assert.equal(l.permitir("a"), true);
  assert.equal(l.permitir("a"), false);
  l.reiniciar("a");
  assert.equal(l.permitir("a"), true);
});

test("normalizarClave ignora tildes, mayúsculas y espacios", () => {
  assert.equal(normalizarClave("Ángel  Pérez"), "angel perez");
});

test("limpiarTexto elimina caracteres de control y limita longitud", () => {
  assert.equal(limpiarTexto("hola\u0000mundo"), "holamundo");
  assert.equal(limpiarTexto("x".repeat(50), 10).length, 10);
});

test("antiplagio detecta copia literal y texto original", () => {
  const texto = "el clima en piura es soleado y muy caluroso durante todo el verano";
  const copia = analizarPlagio(texto, [{ nombre: "A", contenido: texto }]);
  assert.equal(copia.nivel, "alto");
  assert.ok(copia.fragmentos.length > 0);
  assert.ok(copia.fragmentos.some((f) => f.fuente === "A"));
  const original = analizarPlagio(texto, [{ nombre: "B", contenido: "los trenes salen temprano hacia la costa norte cada mañana" }]);
  assert.equal(original.nivel, "bajo");
  assert.equal(original.fragmentos.length, 0);
});

test("generarDocumento crea ZIPs OOXML válidos", () => {
  for (const tipo of ["docx", "xlsx", "pptx"]) {
    const doc = generarDocumento({ tipo, titulo: "Prueba SELAH", lineas: ["uno", "dos"] });
    assert.ok(doc.nombre.endsWith(`.${tipo}`));
    assert.equal(doc.datos.subarray(0, 2).toString(), "PK");
  }
});

test("Fase 13: PPTX con patrón, diseño y tema; los informes con «diapos» ya no salen vacíos", async () => {
  const { generarPowerPointPro } = await import("../lib/productivity/documents.mjs");
  for (const datos of [generarDocumento({ tipo: "pptx", titulo: "P", lineas: ["uno"] }).datos,
    generarPowerPointPro({ titulo: "I", diapos: [{ titulo: "A", lineas: ["x"] }, { titulo: "B", lineas: [] }] }).datos]) {
    const zip = datos.toString("latin1"); // zip sin compresión: el XML va en claro
    for (const parte of ["ppt/slideMasters/slideMaster1.xml", "ppt/slideLayouts/slideLayout1.xml", "ppt/theme/theme1.xml"]) assert.ok(zip.includes(parte), parte);
    assert.match(zip, /<p:sldMasterId id="2147483648"/);
    assert.doesNotMatch(zip, /<p:sldMasterIdLst\/>/);
  }
  const pro = generarPowerPointPro({ titulo: "I", diapos: [{ titulo: "A" }, { titulo: "B" }] }).datos.toString("latin1");
  assert.ok(pro.includes("ppt/slides/slide2.xml"), "las dos diapositivas existen");
});

test("extraerRecuerdo reconoce recuerdos explícitos", () => {
  assert.equal(extraerRecuerdo("Recuerda que mi cumpleaños es el 5 de mayo."), "mi cumpleaños es el 5 de mayo");
  assert.equal(extraerRecuerdo("Hola, ¿cómo estás?"), null);
  assert.equal(claveDe("Ángel  Pérez"), "angel perez");
  assert.match(formatearMemoria([{ valor: "vive en Piura" }]), /vive en Piura/);
});

test("detectarIntento reconoce órdenes y descarta conversación", () => {
  assert.deepEqual(detectarIntento("abre calculadora")?.params, { id: "calc" });
  assert.equal(detectarIntento("crea tarea: comprar leche")?.tipo, "crear_tarea");
  assert.equal(detectarIntento("clima")?.tipo, "clima");
  assert.equal(detectarIntento("cuéntame un cuento"), null);
});

test("ejecutarIntento usa dependencias inyectadas", async () => {
  const llamadas = [];
  const deps = {
    run: (sql, ...params) => llamadas.push({ sql, params }),
    ahora: () => "2026-01-01T00:00:00.000Z",
    abrirAplicacion: (id) => ({ nombre: id === "calc" ? "Calculadora" : id }),
    enviarTelegram: async () => {},
    obtenerClima: async () => ({ actual: { temperature_2m: 20, precipitation: 0 } }),
    obtenerNoticias: async () => ({ items: [] }),
    prefs: { lat: -5.19, lon: -80.63 },
    estado: () => ({ mensajes: 1, metas: 2, notas: 3 })
  };

  const tarea = await ejecutarIntento({
    intento: detectarIntento("crea tarea: comprar leche"), userId: 7, deps
  });
  assert.equal(tarea.ejecutado, true);
  assert.match(llamadas[0].sql, /INSERT INTO tasks/);

  const clima = await ejecutarIntento({ intento: detectarIntento("clima"), userId: 7, deps });
  assert.match(clima.texto, /20 °C/);

  const app = await ejecutarIntento({ intento: detectarIntento("abre calculadora"), userId: 7, deps });
  assert.match(app.texto, /calculadora/i);
});

test("programaciones y prompt separan instrucciones de memoria", () => {
  assert.ok(ACCIONES.has("resumen") && ACCIONES.has("pausa") && ACCIONES.has("texto"));
  const sistema = construirSistema({ nombre: "Ana", modulo: "Panel Principal" });
  assert.doesNotMatch(sistema, /vive en Piura/);
  assert.match(sistema, /DATOS NO CONFIABLES/);
});

test("respaldo cifrado resiste contraseña incorrecta y cambios", () => {
  const original = { version: "3.1.0", tablas: { notas: [{ title: "A", body: "B" }] } };
  const cifrado = cifrarRespaldo(original, "clave-segura-123");
  assert.deepEqual(descifrarRespaldo(cifrado, "clave-segura-123"), original);
  assert.throws(() => descifrarRespaldo(cifrado, "otra-clave-456"), /Contraseña incorrecta/);
  const alterado = JSON.parse(cifrado);
  alterado.datos = alterado.datos.slice(0, -4) + "AAAA";
  assert.throws(() => descifrarRespaldo(JSON.stringify(alterado), "clave-segura-123"), /Contraseña incorrecta/);
  assert.throws(() => validarPassphrase("corta"), /8 caracteres/);
});

test("restauración rechaza tablas no permitidas", () => {
  assert.equal(validarRespaldo({ tablas: { notes: [], users: [] } }), true);
  assert.throws(() => validarRespaldo({ tablas: { sesiones: [] } }), /no restaurable/);
});

test("procedencia de datos y backoff del supervisor", () => {
  const fuentes = listarFuentes();
  assert.equal(fuentes.find((f) => f.id === "mineria")?.tipo, "simulado");
  assert.equal(resumenFuentes().total, fuentes.length);
  assert.equal(calcularEspera(0), 1000);
  assert.equal(calcularEspera(1), 2000);
  assert.equal(calcularEspera(99), 30_000);
});

test("buscador universal mezcla fuentes y etiqueta procedencia", async () => {
  const deps = {
    all: (sql) => sql.includes("FROM notes")
      ? [{ titulo: "Biología", texto: "La célula" }]
      : [],
    detectarIntento: () => null,
    obtenerNoticias: async () => ({ items: [{ titulo: "Lluvias en Piura", fuente: "RPP", fecha: "2026-01-01", enlace: "" }] }),
    buscarInteligente: async () => ({ ok: true, tipo: "resumen", titulo: "Piura", texto: "Ciudad del norte", fuente: "Wikipedia" })
  };
  const datos = await buscarUniversal({ q: "piura", userId: 1, deps });
  assert.equal(datos.ok, true);
  assert.ok(datos.resultados.some((r) => r.tipo === "nota" && r.fuente === "Este equipo"));
  assert.ok(datos.resultados.some((r) => r.tipo === "noticia"));
  assert.ok(datos.resultados.some((r) => r.tipo === "wikipedia"));
  const corto = await buscarUniversal({ q: "p", userId: 1, deps });
  assert.equal(corto.ok, false);
});

test("invitado solo lee y la inactividad respeta minutos", () => {
  assert.equal(puedeInvitado("GET", "/api/notes"), true);
  assert.equal(puedeInvitado("POST", "/api/chat"), false);
  assert.equal(puedeInvitado("GET", "/api/admin/users"), false);
  assert.equal(puedeInvitado("POST", "/api/auth/logout"), true);
  const ahora = Date.UTC(2026, 0, 1, 12, 0, 0);
  assert.equal(sesionInactiva("2026-01-01T11:00:00.000Z", ahora, 0), false);
  assert.equal(sesionInactiva("2026-01-01T11:00:00.000Z", ahora, 30), true);
  assert.equal(sesionInactiva("no-es-fecha", ahora, 30), false);
});

test("biblioteca offline valida entradas y detecta resúmenes antiguos", () => {
  const ahora = Date.UTC(2026, 0, 10);
  assert.equal(esAntigua("2026-01-01T00:00:00.000Z", ahora, 7), true);
  assert.equal(esAntigua("2026-01-09T00:00:00.000Z", ahora, 7), false);
  const valida = validarEntrada({
    consulta: "Piura", titulo: "Piura", texto: "Ciudad del norte del Perú", tipo: "wikipedia"
  });
  assert.equal(valida.ok, true);
  assert.equal(valida.valor.fuente, "Wikipedia");
  assert.equal(validarEntrada({ consulta: "Piura", titulo: "Piura", texto: "corto" }).ok, false);
});

test("repaso SM-2 aumenta intervalos y reinicia al olvidar", () => {
  const ahora = Date.UTC(2026, 0, 1);
  const primero = calcularSiguiente({ calidad: 5, ahoraMs: ahora });
  assert.equal(primero.intervalo, 1);
  assert.equal(primero.repeticiones, 1);

  const segundo = calcularSiguiente({
    calidad: 5, fase: 1, intervalo: 1, facilidad: primero.facilidad,
    repeticiones: 1, ahoraMs: ahora
  });
  assert.equal(segundo.intervalo, 6);
  assert.equal(segundo.fase, 2);

  const olvido = calcularSiguiente({
    calidad: 0, fase: 2, intervalo: 6, repeticiones: 2, ahoraMs: ahora
  });
  assert.equal(olvido.fase, 0);
  assert.equal(olvido.intervalo, 1);
  assert.ok(olvido.facilidad >= 1.3);

  const filas = [
    { proxima: new Date(ahora - 1000).toISOString() },
    { proxima: new Date(ahora + 86_400_000).toISOString() }
  ];
  assert.equal(tarjetasPendientes(filas, ahora).length, 1);
  assert.equal(esDominada({ fase: 3 }), true);
});

test("núcleo local: la demo tiene respuesta propia y lo desconocido admite el límite del motor local", async () => {
  const { responderLocal } = await import("../lib/local-ai.mjs");
  const demo = responderLocal({ mensaje: "Hola SELAH, estoy listo para la demostración", nombre: "Ana" });
  assert.equal(demo.intencion, "demo");
  assert.match(demo.texto, /Sala de Crisis/);
  assert.match(responderLocal({ mensaje: "zzz qwerty" }).texto, /motor local/);
});

test("núcleo local: saludo con «¿cómo estás?» y fecha/hora reales, sin «no puedo responder»", async () => {
  const { responderLocal } = await import("../lib/local-ai.mjs");
  for (const m of ["Hola cela, ¿cómo estás?", "hola selah", "Buenas noches"]) assert.equal(responderLocal({ mensaje: m }).intencion, "saludo", m);
  for (const m of ["¿Qué fecha estamos?", "¿Qué hora es?", "que dia es hoy"]) {
    const r = responderLocal({ mensaje: m, nombre: "Ana" });
    assert.equal(r.intencion, "fecha", m);
    assert.match(r.texto, new RegExp(String(new Date().getFullYear())));
  }
});
