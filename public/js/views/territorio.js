// ==========================================================
// js/views/territorio.js · Territorio y riesgo
//   · Clima y lluvia (Open-Meteo, sin clave)
//   · Sismos y tsunami (USGS + NOAA/NWS/PTWC)
//   · Mapa minero en vivo (OSM + telemetría simulada honesta)
// ==========================================================
import {
  $, $$, esc, api, estado, icono, ir, hora, hace, fecha, toast, guardarPref,
  graficoBarras, vacio, cargando, urlExterna
} from "../core.js";
import { Mapa } from "../map.js";
import { badgeFuente } from "../fuentes.js";

export async function territorio(root, ctx) {
  if (ctx.tab.id === "clima") return clima(root, ctx);
  if (ctx.tab.id === "sismos") return sismos(root, ctx);
  return mineria(root, ctx);
}

// ==========================================================
// 1. CLIMA
// ==========================================================
const CLIMA_TEXTO = {
  0: ["Despejado", "sol"], 1: ["Mayormente despejado", "sol"], 2: ["Parcialmente nublado", "sol"],
  3: ["Nublado", "nube"], 45: ["Niebla", "nube"], 48: ["Niebla helada", "nube"],
  51: ["Llovizna ligera", "lluvia"], 53: ["Llovizna", "lluvia"], 55: ["Llovizna intensa", "lluvia"],
  56: ["Llovizna helada", "lluvia"], 57: ["Llovizna helada", "lluvia"],
  61: ["Lluvia ligera", "lluvia"], 63: ["Lluvia", "lluvia"], 65: ["Lluvia fuerte", "lluvia"],
  66: ["Lluvia helada", "lluvia"], 67: ["Lluvia helada", "lluvia"],
  71: ["Nieve ligera", "nieve"], 73: ["Nieve", "nieve"], 75: ["Nieve fuerte", "nieve"], 77: ["Granos de nieve", "nieve"],
  80: ["Chubascos", "lluvia"], 81: ["Chubascos fuertes", "lluvia"], 82: ["Chubascos violentos", "lluvia"],
  85: ["Chubascos de nieve", "nieve"], 86: ["Chubascos de nieve", "nieve"],
  95: ["Tormenta", "rayo"], 96: ["Tormenta con granizo", "rayo"], 99: ["Tormenta fuerte", "rayo"]
};

function describirClima(codigo) {
  return CLIMA_TEXTO[codigo] || ["Variable", "nube"];
}

async function clima(root, ctx) {
  ctx.acciones(`
    ${badgeFuente("clima")}
    <button class="btn btn--chico" id="climaUbicacion">${icono("globo", 14)} Usar mi ubicación</button>
    <button class="btn btn--chico" id="climaRefrescar">${icono("refresh", 14)} Actualizar</button>
  `);
  root.innerHTML = cargando("Consultando el clima de tu zona…");

  let datos;
  try {
    datos = await api(`/api/weather?lat=${estado.prefs.lat}&lon=${estado.prefs.lon}`);
  } catch (error) {
    $("#climaUbicacion")?.parentElement?.querySelector(".badge-fuente")?.remove();   // la fuente falló: no mostrarla como activa
    root.innerHTML = `
      <div class="alerta alerta--rojo"><span>${icono("alerta", 16)}</span><div><b>No pude consultar el clima.</b> ${esc(error.message)}<br>Revisa tu conexión o cambia la ubicación.</div></div>
      ${ubicacionHtml()}
    `;
    conectarUbicacion(root);
    return;
  }

  const actual = datos.actual || {};
  const diario = datos.porDia || {};
  const horario = datos.porHora || {};
  const [descripcion, tipo] = describirClima(actual.weather_code);
  const lluviaHoy = diario.precipitation_probability_max?.[0] ?? 0;
  const alerta = lluviaHoy >= 75 ? "rojo" : lluviaHoy >= 50 ? "oro" : "ok";

  root.innerHTML = `
    <div class="clima-grid">
      <article class="tarjeta tarjeta--hud clima-actual">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> AHORA EN ${esc(estado.prefs.ciudad || "TU ZONA").toUpperCase()}</h3>
          <span class="etiqueta-mini">${esc(datos.zona || "LOCAL")}</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="clima-temp">
            <div>
              <b>${Math.round(actual.temperature_2m ?? 0)}°</b>
              <small>${esc(descripcion)}</small>
            </div>
            <div class="clima-icono">${icono(tipo === "sol" ? "sol" : tipo === "lluvia" ? "onda" : tipo === "rayo" ? "alerta" : "globo", 46)}</div>
          </div>
          <div class="clima-datos">
            <span><small>Sensación</small><b>${Math.round(actual.apparent_temperature ?? 0)}°</b></span>
            <span><small>Humedad</small><b>${actual.relative_humidity_2m ?? "—"}%</b></span>
            <span><small>Viento</small><b>${Math.round(actual.wind_speed_10m ?? 0)} km/h</b></span>
            <span><small>Lluvia hoy</small><b>${lluviaHoy}%</b></span>
          </div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> AVISO DE LLUVIA</h3><span class="chip chip--${alerta === "rojo" ? "peligro" : alerta === "oro" ? "alerta" : "ok"}">${lluviaHoy >= 50 ? "PRECAUCIÓN" : "ESTABLE"}</span></header>
        <div class="tarjeta__cuerpo">
          <div class="alerta alerta--${alerta === "rojo" ? "rojo" : alerta === "oro" ? "oro" : "ok"}">
            <span>${icono(lluviaHoy >= 50 ? "alerta" : "check", 16)}</span>
            <div>${lluviaHoy >= 75
              ? "Probabilidad muy alta de lluvia. Evita cruzar quebradas, asegura documentos y ten lista una ruta alta."
              : lluviaHoy >= 50
                ? "Puede llover. Lleva paraguas y evita zonas bajas si el agua empieza a subir."
                : "Sin señales fuertes de lluvia para hoy. Aun así, revisa el pronóstico por hora."}</div>
          </div>
          <div class="dato-linea mt-12"><span>Máxima / mínima</span><b>${Math.round(diario.temperature_2m_max?.[0] ?? 0)}° / ${Math.round(diario.temperature_2m_min?.[0] ?? 0)}°</b></div>
          <div class="dato-linea"><span>Amanecer</span><b>${horaTexto(diario.sunrise?.[0])}</b></div>
          <div class="dato-linea"><span>Atardecer</span><b>${horaTexto(diario.sunset?.[0])}</b></div>
          <p class="texto-tenue mt-8">Fuente: Open-Meteo. Actualizado ${hace(datos.actualizado)}.</p>
        </div>
      </article>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> PRÓXIMAS 24 HORAS · PROBABILIDAD DE LLUVIA</h3><span class="etiqueta-mini">%</span></header>
      <div class="tarjeta__cuerpo">
        <canvas id="climaHoras"></canvas>
      </div>
    </article>

    <div class="grid-2 mt-16">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> PRÓXIMOS 7 DÍAS</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="dias-lista">
            ${(diario.time || []).map((dia, i) => {
              const [texto] = describirClima(diario.weather_code?.[i]);
              const nombre = new Date(`${dia}T12:00:00`).toLocaleDateString("es-PE", { weekday: "short" });
              return `<div class="dia-card ${i === 0 ? "hoy" : ""}">
                <small>${i === 0 ? "HOY" : nombre.toUpperCase()}</small>
                <b>${Math.round(diario.temperature_2m_max?.[i] ?? 0)}°</b>
                <span>${Math.round(diario.temperature_2m_min?.[i] ?? 0)}°</span>
                <em>${diario.precipitation_probability_max?.[i] ?? 0}%</em>
                <i>${esc(texto)}</i>
              </div>`;
            }).join("")}
          </div>
        </div>
      </article>

      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> UBICACIÓN</h3></header>
        <div class="tarjeta__cuerpo">
          <div class="campo"><label for="ciudadInput">Ciudad</label><input id="ciudadInput" value="${esc(estado.prefs.ciudad || "Piura")}" maxlength="40"></div>
          <div class="fila-campos">
            <div class="campo"><label for="latInput">Latitud</label><input id="latInput" type="number" step="0.0001" value="${estado.prefs.lat}"></div>
            <div class="campo"><label for="lonInput">Longitud</label><input id="lonInput" type="number" step="0.0001" value="${estado.prefs.lon}"></div>
          </div>
          <div class="fila">
            <button class="btn btn--oro" id="climaGuardar">${icono("check", 14)} Guardar ubicación</button>
            <button class="btn btn--fantasma" id="climaGeo">${icono("globo", 14)} Detectar</button>
          </div>
          <p class="texto-tenue mt-8">La ubicación se guarda solo en tu perfil local. El clima se consulta a Open-Meteo con esas coordenadas.</p>
        </div>
      </article>
    </div>
  `;

  const ahora = new Date();
  const horas = horario.time || [];
  let inicio = horas.findIndex((t) => new Date(t) >= ahora);
  if (inicio < 0) inicio = 0;
  const rebanada = horas.slice(inicio, inicio + 24);
  const probs = (horario.precipitation_probability || []).slice(inicio, inicio + 24);
  const temps = (horario.temperature_2m || []).slice(inicio, inicio + 24);

  graficoBarras($("#climaHoras", root), probs.map((p, i) => ({
    valor: p,
    etiqueta: new Date(rebanada[i]).toLocaleTimeString("es-PE", { hour: "2-digit" }),
    color: p >= 70 ? "#8FB6E8" : p >= 40 ? "#E7C98F" : "#5FD3C4"
  })), { alto: 180 });
  const tempNodo = $("#climaHoras", root);
  if (tempNodo) tempNodo.title = `Temperatura: ${temps.map((t) => Math.round(t)).join("°, ")}°`;

  conectarUbicacion(root);
  $("#climaRefrescar")?.addEventListener("click", () => ir("territorio", "clima"));
}

function horaTexto(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
}

function ubicacionHtml() {
  return `<article class="tarjeta mt-16">
    <header class="tarjeta__cab"><h3><span class="led"></span> UBICACIÓN</h3></header>
    <div class="tarjeta__cuerpo ubicacion-form">
      <div class="campo"><label for="ciudadInput">Ciudad</label><input id="ciudadInput" maxlength="40" value="${esc(estado.prefs.ciudad || "Piura")}"></div>
      <div class="campo"><label for="latInput">Latitud</label><input id="latInput" type="number" step="0.0001" value="${estado.prefs.lat}"></div>
      <div class="campo"><label for="lonInput">Longitud</label><input id="lonInput" type="number" step="0.0001" value="${estado.prefs.lon}"></div>
      <button class="btn btn--oro" id="climaGuardar">Guardar ubicación</button>
    </div>
  </article>`;
}

function conectarUbicacion(root) {
  $("#climaGuardar", root)?.addEventListener("click", async () => {
    const lat = Number($("#latInput", root).value);
    const lon = Number($("#lonInput", root).value);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      toast("Coordenadas inválidas.", "error");
      return;
    }
    await guardarPref("ciudad", $("#ciudadInput", root).value.trim() || "Mi zona");
    await guardarPref("lat", lat);
    await guardarPref("lon", lon);
    toast("Ubicación guardada.", "ok");
    ir("territorio", "clima");
  });

  const detectar = () => {
    if (!navigator.geolocation) return toast("Tu navegador no comparte ubicación.", "error");
    navigator.geolocation.getCurrentPosition(async (pos) => {
      await guardarPref("lat", Number(pos.coords.latitude.toFixed(4)));
      await guardarPref("lon", Number(pos.coords.longitude.toFixed(4)));
      await guardarPref("ciudad", "Mi ubicación");
      toast("Ubicación detectada.", "ok");
      ir("territorio", "clima");
    }, () => toast("No diste permiso de ubicación.", "error"), { timeout: 8000 });
  };
  $("#climaGeo", root)?.addEventListener("click", detectar);
  $("#climaUbicacion")?.addEventListener("click", detectar);
}

// ==========================================================
// 2. SISMOS Y TSUNAMI
// ==========================================================
async function sismos(root, ctx) {
  ctx.acciones(`${badgeFuente("sismos")} ${badgeFuente("tsunami")}
    <button class="btn btn--chico" id="sismosRefrescar">${icono("refresh", 14)} Actualizar</button>`);
  root.innerHTML = cargando("Consultando USGS y boletines de tsunami…");

  let datos, tsunami;
  try {
    [datos, tsunami] = await Promise.all([
      api("/api/quakes?min=4.5"),
      api("/api/tsunami").catch(() => null)
    ]);
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${icono("alerta", 16)} <div><b>No pude consultar los sismos.</b> ${esc(error.message)}</div></div>`;
    return;
  }

  const lista = (datos.sismos || []).slice(0, 40);
  root.innerHTML = `
    <div class="grid-2">
      <article class="tarjeta">
        <header class="tarjeta__cab"><h3><span class="led"></span> MAPA MUNDIAL · USGS</h3><span class="etiqueta-mini">${lista.length} EVENTOS</span></header>
        <div class="tarjeta__cuerpo">
          <div class="mapa">
            <canvas id="mapaSismos"></canvas>
            <div class="mapa__controles">
              <button id="sismosZoomMas" aria-label="Acercar">+</button>
              <button id="sismosZoomMenos" aria-label="Alejar">−</button>
            </div>
            <div class="mapa__hud">© OpenStreetMap · USGS</div>
          </div>
          <div class="mapa__leyenda">
            <span><i style="background:#E7C98F"></i> M 4.5–5.4</span>
            <span><i style="background:#E8B27A"></i> M 5.5–6.4</span>
            <span><i style="background:#E38A86"></i> M 6.5+</span>
            <span><i style="background:#5FD3C4"></i> Alerta tsunami</span>
          </div>
        </div>
      </article>

      <aside class="columna">
        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> TSUNAMI</h3><span class="chip chip--${tsunami?.alertaActiva ? "peligro" : "ok"}">${tsunami?.alertaActiva ? "ALERTA ACTIVA" : "SIN ALERTA"}</span></header>
          <div class="tarjeta__cuerpo">
            <p class="texto-suave" style="font-size:.78rem">${esc(tsunami?.resumen || "No se pudo consultar el boletín.")}</p>
            ${(tsunami?.eventos || []).slice(0, 3).map((e) => `
              <div class="dato-linea"><span>${esc(e.titulo)}</span><b>${e.tipo === "alerta" ? "ALERTA" : "BOLETÍN"}</b></div>
            `).join("")}
            <p class="texto-tenue mt-8">Fuente: ${esc(tsunami?.fuente || "NOAA/NWS/PTWC")}. Si el sismo es fuerte y estás en la costa, aléjate a un punto alto sin esperar la alerta.</p>
          </div>
        </article>

        <article class="tarjeta">
          <header class="tarjeta__cab"><h3><span class="led"></span> PROTOCOLO</h3></header>
          <div class="tarjeta__cuerpo">
            <ol class="pasos">
              <li>Agáchate, cúbrete y sujétate. Aléjate de ventanas.</li>
              <li>Si estás en la costa y el sismo fue fuerte, sube a un lugar alto.</li>
              <li>No uses ascensores ni enciendas fósforos.</li>
              <li>Ten a mano agua, linterna y documentos.</li>
            </ol>
          </div>
        </article>
      </aside>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> ÚLTIMOS SISMOS</h3><span class="etiqueta-mini">USGS · MUNDO</span></header>
      <div class="tarjeta__cuerpo">
        <div class="tabla-envoltura">
          <table class="tabla">
            <thead><tr><th>Hora</th><th>Magnitud</th><th>Lugar</th><th>Prof.</th><th>Tsunami</th><th></th></tr></thead>
            <tbody>
              ${lista.map((s) => `
                <tr>
                  <td>${hace(s.hora)}</td>
                  <td class="num" style="color:${s.magnitud >= 6.5 ? "#E38A86" : s.magnitud >= 5.5 ? "#E8B27A" : "#E7C98F"}">${Number(s.magnitud ?? 0).toFixed(1)}</td>
                  <td>${esc(s.lugar || "—")}</td>
                  <td>${Math.round(s.profundidad || 0)} km</td>
                  <td>${s.tsunami ? "SÍ" : "—"}</td>
                  <td><a href="${esc(urlExterna(s.url) || "#")}" target="_blank" rel="noopener noreferrer">Detalle</a></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </article>
  `;

  const mapa = new Mapa($("#mapaSismos", root), {
    centro: { lat: 0, lon: -30 },
    zoom: 1,
    minZoom: 1,
    maxZoom: 8,
    alMarcador: (m) => toast(`${m.etiqueta} · M${m.magnitud}`, "info", 5000),
    avisoError: (m) => toast(m, "info", 6000)
  });
  mapa.setMarcadores(lista.map((s) => ({
    lat: s.lat, lon: s.lon,
    color: s.tsunami ? "#5FD3C4" : s.magnitud >= 6.5 ? "#E38A86" : s.magnitud >= 5.5 ? "#E8B27A" : "#E7C98F",
    radio: Math.max(3, Math.min(9, Number(s.magnitud) * 1.3)),
    etiqueta: `M${Number(s.magnitud).toFixed(1)} ${s.lugar?.split(" of ").at(-1)?.slice(0, 18) || ""}`,
    magnitud: s.magnitud
  })));
  ctx.alSalir(() => mapa.destruir());

  $("#sismosZoomMas", root).addEventListener("click", () => mapa.acercar());
  $("#sismosZoomMenos", root).addEventListener("click", () => mapa.alejar());
  $("#sismosRefrescar")?.addEventListener("click", () => ir("territorio", "sismos"));
}

// ==========================================================
// 3. MAPA MINERO EN VIVO
// ==========================================================
async function mineria(root, ctx) {
  ctx.acciones(`${badgeFuente("mineria")} ${badgeFuente("mapa")}`);
  root.innerHTML = cargando("Conectando con sensores y mapa…");

  let datos;
  try {
    datos = await api("/api/mining");
  } catch (error) {
    root.innerHTML = `<div class="alerta alerta--rojo">${icono("alerta", 16)} <div>${esc(error.message)}</div></div>`;
    return;
  }

  let sitios = datos.sitios || [];
  let seleccionado = sitios[0];

  root.innerHTML = `
    <div class="mineria-grid">
      <article class="tarjeta mineria-mapa">
        <header class="tarjeta__cab">
          <h3><span class="led"></span> OPERACIONES · PERÚ</h3>
          <span class="etiqueta-mini" id="mineriaHora">AHORA</span>
        </header>
        <div class="tarjeta__cuerpo">
          <div class="mapa">
            <canvas id="mapaMinero"></canvas>
            <div class="mapa__controles">
              <button id="minZoomMas" aria-label="Acercar">+</button>
              <button id="minZoomMenos" aria-label="Alejar">−</button>
            </div>
            <div class="mapa__hud">© OpenStreetMap · telemetría simulada</div>
          </div>
          <div class="mapa__leyenda">
            <span><i style="background:#86D3A8"></i> Normal</span>
            <span><i style="background:#E7C98F"></i> Atención</span>
            <span><i style="background:#E38A86"></i> Crítico</span>
            <span class="texto-tenue">Haz clic en un punto para ver sus sensores.</span>
          </div>
        </div>
      </article>

      <aside class="tarjeta mineria-detalle">
        <header class="tarjeta__cab"><h3><span class="led"></span> SENSORES</h3><span class="chip" id="mineriaAlerta">—</span></header>
        <div class="tarjeta__cuerpo" id="mineriaPanel">${panelSitio(seleccionado)}</div>
      </aside>
    </div>

    <article class="tarjeta mt-16">
      <header class="tarjeta__cab"><h3><span class="led"></span> OPERACIONES MONITOREADAS</h3><span class="etiqueta-mini">${sitios.length}</span></header>
      <div class="tarjeta__cuerpo">
        <div class="mineria-lista">
          ${sitios.map((s) => `
            <button class="mineria-item" data-sitio="${s.id}">
              <span class="punto ${s.alerta === "crítico" ? "punto--rojo" : s.alerta === "atención" ? "punto--oro" : ""}"></span>
              <b>${esc(s.nombre)}</b>
              <small>${esc(s.region)} · ${esc(s.mineral)}</small>
              <span class="chip chip--${s.alerta === "crítico" ? "peligro" : s.alerta === "atención" ? "alerta" : "ok"}">${esc(s.alerta)}</span>
            </button>`).join("")}
        </div>
      </div>
    </article>
  `;

  const mapa = new Mapa($("#mapaMinero", root), {
    centro: { lat: -9.2, lon: -75.2 },
    zoom: 5,
    minZoom: 3,
    maxZoom: 12,
    alMarcador: (m) => seleccionar(m.id),
    avisoError: (m) => toast(m, "info", 6000)
  });

  function colorSitio(s) {
    return s.alerta === "crítico" ? "#E38A86" : s.alerta === "atención" ? "#E7C98F" : "#86D3A8";
  }

  function pintarMapa() {
    mapa.setMarcadores(sitios.map((s) => ({
      id: s.id, lat: s.lat, lon: s.lon,
      color: colorSitio(s), radio: 5,
      etiqueta: s.nombre
    })));
  }
  pintarMapa();

  function seleccionar(id) {
    seleccionado = sitios.find((s) => s.id === id) || sitios[0];
    $("#mineriaPanel", root).innerHTML = panelSitio(seleccionado);
    const alerta = $("#mineriaAlerta", root);
    alerta.textContent = seleccionado.alerta.toUpperCase();
    alerta.className = `chip chip--${seleccionado.alerta === "crítico" ? "peligro" : seleccionado.alerta === "atención" ? "alerta" : "ok"}`;
    $$("[data-sitio]", root).forEach((b) => b.classList.toggle("on", b.dataset.sitio === id));
  }

  $$("[data-sitio]", root).forEach((boton) => {
    boton.addEventListener("click", () => seleccionar(boton.dataset.sitio));
  });

  $("#minZoomMas", root).addEventListener("click", () => mapa.acercar());
  $("#minZoomMenos", root).addEventListener("click", () => mapa.alejar());
  seleccionar(seleccionado.id);

  const temporizador = setInterval(async () => {
    try {
      const nuevo = await api("/api/mining/live");
      sitios = nuevo.sitios || sitios;
      pintarMapa();
      if (seleccionado) seleccionar(seleccionado.id);
      $("#mineriaHora", root).textContent = `ACT. ${hora(nuevo.actualizado)}`;
    } catch {}
  }, 8000);

  ctx.alSalir(() => {
    clearInterval(temporizador);
    mapa.destruir();
  });
}

function panelSitio(s) {
  if (!s) return vacio("globo", "Sin datos", "Selecciona una operación.");
  const barra = (etiqueta, valor, max, color, sufijo = "") => `
    <div class="sensor">
      <div class="fila fila--sep"><small>${etiqueta}</small><b>${Math.round(valor)}${sufijo}</b></div>
      <div class="medidor"><i style="width:${Math.min(100, (valor / max) * 100)}%;background:${color}"></i></div>
    </div>`;

  return `
    <h4>${esc(s.nombre)}</h4>
    <p class="texto-tenue" style="font-size:.68rem">${esc(s.region)} · ${esc(s.mineral)} · ${esc(s.tipo)}</p>
    <div class="scan-resultados mt-12">
      <div class="scan-dato"><b>${Math.round(s.vibracion * 10) / 10}</b><small>Vibración mm/s</small></div>
      <div class="scan-dato"><b>${Math.round(s.pm25)}</b><small>PM2.5</small></div>
      <div class="scan-dato"><b>${Math.round(s.trabajadores)}</b><small>Personas</small></div>
    </div>
    <div class="sensores mt-12">
      ${barra("Temperatura", s.temperatura, 40, "#E7C98F", "°C")}
      ${barra("Humedad", s.humedad, 100, "#5FD3C4", "%")}
      ${barra("Vibración", s.vibracion, 6, s.vibracion > 4 ? "#E38A86" : "#8FB6E8", " mm/s")}
      ${barra("Calidad del aire", s.pm25, 80, s.pm25 > 55 ? "#E38A86" : "#86D3A8", " µg")}
      ${barra("Producción", s.produccion, 100, "#E7C98F", "%")}
      ${barra("Nivel de agua", s.nivelAgua, 100, "#8FB6E8", "%")}
    </div>
    <p class="texto-tenue mt-12">Lectura ${hace(s.ultima)}. Los valores son simulados sobre ubicaciones reales; los sismos del mapa sí son USGS.</p>
  `;
}
