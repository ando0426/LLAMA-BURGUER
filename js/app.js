"use strict";
/* ============================================================
   Utilidades de seguridad
   ============================================================ */
/* Escapa texto antes de meterlo en HTML (evita XSS) */
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* Limpia lo que escribe el cliente: sin caracteres de control ni < > y con largo máximo */
const limpiar = (t, max = 140) => String(t || "").replace(/[\u0000-\u001F\u007F<>]/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, max);

/* ============================================================
   ¿De dónde viene el cliente? (Instagram, Facebook, TikTok…)
   Usa ?origen=instagram en el enlace de la bio, o lo detecta solo.
   ============================================================ */
const ORIGEN = (() => {
  const nombres = { ig: "Instagram", instagram: "Instagram", fb: "Facebook", facebook: "Facebook", tiktok: "TikTok", tt: "TikTok", whatsapp: "WhatsApp", wa: "WhatsApp", google: "Google", qr: "Código QR", volante: "Volante" };
  try {
    const q = new URLSearchParams(location.search);
    const v = (q.get("origen") || q.get("utm_source") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 20);
    if (v) { const o = nombres[v] || v; sessionStorage.setItem("llama-origen", o); return o; }
    const guardado = sessionStorage.getItem("llama-origen"); if (guardado) return guardado;
    const r = document.referrer;
    const o = /instagram/.test(r) ? "Instagram" : /facebook|fb\.com/.test(r) ? "Facebook" : /tiktok/.test(r) ? "TikTok" : /google\./.test(r) ? "Google" : "";
    if (o) sessionStorage.setItem("llama-origen", o);
    return o;
  } catch (e) { return ""; }
})();
const waUrl = texto => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto + (ORIGEN ? ` (vengo de ${ORIGEN})` : ""))}`;

const stackEl = document.getElementById("burgerStack");
const legendEl = document.getElementById("legend");
const infoPrice = document.getElementById("infoPrice");
const infoName = document.getElementById("infoName");
const infoTagline = document.getElementById("infoTagline");
const infoWhatsapp = document.getElementById("infoWhatsapp");
const explodeBtn = document.getElementById("explodeBtn");
const tabs = document.querySelectorAll(".tab-btn");

let currentBurger = "especial";
let isExploded = false;

function waLink(burgerName){
  return waUrl(`Hola, quiero pedir la hamburguesa ${burgerName}. Confírmame los pasos, por favor.`);
}

function renderBurger(key){
  const data = BURGERS[key];
  currentBurger = key;

  // Info lateral
  infoPrice.textContent = data.price;
  infoName.textContent = data.name;
  infoTagline.textContent = data.tagline;
  infoWhatsapp.onclick = () => abrirPlato(key);

  // Pestañas
  tabs.forEach(t => {
    const active = t.dataset.burger === key;
    t.classList.toggle("active", active);
    t.setAttribute("aria-selected", active);
  });

  // Capas de la hamburguesa
  stackEl.innerHTML = "";
  data.layers.forEach((layer, i) => {
    const div = document.createElement("div");
    div.className = `layer layer--${layer.shape}`;
    div.style.setProperty("--i", i);
    div.dataset.index = i;
    paintLayer(div, layer.shape);

    const badge = document.createElement("div");
    badge.className = `badge badge-${layer.side}`;
    badge.innerHTML = `<span class="num">${layer.n}</span><span class="lbl">${esc(layer.name)}</span>`;
    div.appendChild(badge);

    div.addEventListener("mouseenter", () => setActive(i));
    div.addEventListener("mouseleave", () => setActive(null));
    stackEl.appendChild(div);
  });
  stackEl.classList.toggle("exploded", isExploded);

  // Leyenda
  legendEl.innerHTML = "";
  data.layers.forEach((layer, i) => {
    const item = document.createElement("div");
    item.className = "legend-item";
    item.dataset.index = i;
    item.innerHTML = `<span class="legend-num">${layer.n}</span><span class="legend-name">${esc(layer.name)}</span>`;
    item.addEventListener("mouseenter", () => setActive(i));
    item.addEventListener("mouseleave", () => setActive(null));
    legendEl.appendChild(item);
  });
}

function setActive(index){
  document.querySelectorAll(".burger-stack .layer").forEach(l => {
    l.classList.toggle("is-active", Number(l.dataset.index) === index);
  });
  document.querySelectorAll(".legend-item").forEach(l => {
    l.classList.toggle("active", Number(l.dataset.index) === index);
  });
}

function setExploded(state){
  isExploded = state;
  stackEl.classList.toggle("exploded", isExploded);
  explodeBtn.textContent = isExploded ? "Ensamblar de nuevo" : "Separar capas";
}

// Pestañas
tabs.forEach(t => t.addEventListener("click", () => renderBurger(t.dataset.burger)));

// Botón separar / ensamblar
explodeBtn.addEventListener("click", () => setExploded(!isExploded));

// Al entrar en vista la sección de anatomía, un único momento de animación automática
const anatomySection = document.getElementById("anatomia");
const io = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting && !isExploded){
      setExploded(true);
      io.disconnect();
    }
  });
}, { threshold: .4 });
io.observe(anatomySection);

// Botones "Ver anatomía" del menú: cambian de pestaña, hacen scroll y explotan
document.querySelectorAll("[data-ver-anatomia]").forEach(btn => {
  btn.addEventListener("click", () => {
    renderBurger(btn.dataset.verAnatomia);
    setExploded(true);
    document.getElementById("anatomia").scrollIntoView({ behavior: "smooth" });
  });
});

// Botones "Pedir por WhatsApp" del menú
document.querySelectorAll("[data-whatsapp]").forEach(a => {
  a.href = waLink(a.dataset.whatsapp);
});

// Menú móvil
const navToggle = document.getElementById("navToggle");
const siteHeader = document.getElementById("siteHeader");
function menuMovil(abrirlo){
  siteHeader.classList.toggle("nav-open", abrirlo);
  navToggle.setAttribute("aria-expanded", abrirlo);
  navToggle.setAttribute("aria-label", abrirlo ? "Cerrar menú" : "Abrir menú");
}
navToggle.addEventListener("click", () => menuMovil(!siteHeader.classList.contains("nav-open")));
document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => menuMovil(false)));
addEventListener("keydown", e => { if (e.key === "Escape" && siteHeader.classList.contains("nav-open")) { menuMovil(false); navToggle.focus(); } });

// Brasas ambientales del hero
const emberField = document.getElementById("emberField");
for (let i = 0; i < (innerWidth < 720 ? 5 : 10); i++){
  const dot = document.createElement("div");
  dot.className = "ember-dot";
  dot.style.left = `${10 + Math.random() * 80}%`;
  dot.style.animationDelay = `${Math.random() * 6}s`;
  dot.style.animationDuration = `${5 + Math.random() * 3}s`;
  emberField.appendChild(dot);
}

// Mini hamburguesa del hero con las mismas ilustraciones
document.querySelectorAll(".hero-mini-burger .layer").forEach((el, i, all) => {
  const shape = [...el.classList].find(c => c.startsWith("layer--")).slice(7);
  el.style.position = "relative";
  el.style.zIndex = all.length - i;
  paintLayer(el, shape);
});

// Año del footer
document.getElementById("footerNote").textContent =
  `Cocina de domicilios en Itagüí, Antioquia · Pedidos por WhatsApp · © ${new Date().getFullYear()} LLAMA° Burger`;

/* Momentos de la animación dentro de cada plato (0 = empieza, 1 = termina) */
const TIEMPOS = {
  armadoFin: .50,               // la hamburguesa queda completa
  textoIni: .22, textoFin: .36, // el texto sale cuando va por la mitad
  fuegoIni: .46, fuegoFin: .60, // se enciende el fuego
  salidaIni: .90                // el plato sale para dar paso al siguiente
};
const SEGUNDOS_POR_PLATO = 7;    // velocidad del botón ▶

const menuScroll = document.getElementById("menuScroll");
const PLATOS_MENU = Object.keys(BURGERS).map((key, n, todos) => {
  const b = BURGERS[key], c = CARTA[key] || { desc: b.tagline, puntos: [] };
  const sec = document.createElement("div");
  sec.className = "plato"; sec.id = `carta-${key}`;
  sec.innerHTML = `
    <div class="escena">
      <div class="texto">
        <div class="contador-plato">${String(n + 1).padStart(2, "0")} / ${String(todos.length).padStart(2, "0")}</div>
        <h3>${b.name.replace(" de ", "<br>de ").replace(/^(\S+) (\S+)$/, "$1<br>$2")}</h3>
        <p class="desc">${esc(c.desc)}</p>
        <div class="precio">$${esc(b.price)}</div>
        <ul class="ticket-list">${c.puntos.map((p, i) => `<li><b>0${i + 1}</b> ${esc(p)}</li>`).join("")}</ul>
        <div class="acciones">
          <div class="cant"><button data-d="-1" aria-label="Quitar una">−</button><span aria-live="polite">1</span><button data-d="1" aria-label="Agregar una">+</button></div>
          <button class="btn btn-fire btn-small pedir">Agregar al pedido</button>
          <button class="btn btn-ghost btn-small" data-ver-anatomia="${key}">Ver anatomía</button>
        </div>
      </div>
      <div class="visual">
        <canvas class="fuego"></canvas>
        <div class="conjunto">
          <div class="pila"></div>
          <div class="plato-base"></div>
        </div>
      </div>
      <svg class="flecha" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
    </div>`;
  menuScroll.appendChild(sec);

  // capas con las mismas ilustraciones de la anatomía
  const pila = sec.querySelector(".pila");
  b.layers.forEach((layer, i) => {
    const div = document.createElement("div");
    div.className = `layer layer--${layer.shape}`;
    div.style.zIndex = 40 - i;
    paintLayer(div, layer.shape);
    pila.appendChild(div);
  });

  // cantidad + WhatsApp
  const cantEl = sec.querySelector(".cant span"), pedir = sec.querySelector(".pedir");
  sec.querySelectorAll(".cant button").forEach(btn => btn.addEventListener("click", () => {
    cantEl.textContent = Math.max(1, Math.min(20, +cantEl.textContent + +btn.dataset.d));
  }));
  pedir.addEventListener("click", () => { abrirPlato(key, +cantEl.textContent); cantEl.textContent = 1; });
  sec.querySelector("[data-ver-anatomia]").addEventListener("click", () => {
    renderBurger(key); setExploded(true);
    document.getElementById("anatomia").scrollIntoView({ behavior: "smooth" });
  });

  return {
    sec, capas: [...pila.children], texto: sec.querySelector(".texto"),
    visual: sec.querySelector(".visual > div"), fuego: new FuegoMenu(sec.querySelector(".fuego"))
  };
});

/* ---------- Fuego con partículas ---------- */
function FuegoMenu(cv){
  const ctx = cv.getContext("2d"); let ps = [], W = 0, H = 0;
  this.intensidad = 0;
  const ajustar = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); W = cv.width = r.width * d; H = cv.height = r.height * d; };
  ajustar(); addEventListener("resize", ajustar);
  this.paso = () => {
    if (this.intensidad <= .01 && !ps.length){ return; }
    ctx.clearRect(0, 0, W, H);
    const n = Math.floor(this.intensidad * 9);
    for (let i = 0; i < n; i++){
      const lado = Math.random() < .5 ? -1 : 1;
      ps.push({ x: W / 2 + lado * W * (.2 + Math.random() * .16) * Math.random() ** .3, y: H * .8,
        vx: (Math.random() - .5) * 1.2 - lado * .4, vy: -(3 + Math.random() * 5) * (H / 700),
        r: (24 + Math.random() * 40) * (W / 700), v: 1, chispa: Math.random() < .06 });
    }
    ctx.globalCompositeOperation = "lighter";
    ps = ps.filter(p => {
      p.x += p.vx; p.y += p.vy; p.v -= p.chispa ? .007 : .013; p.r *= p.chispa ? .995 : .982;
      if (p.v <= 0) return false;
      if (p.chispa){ ctx.fillStyle = `rgba(232,163,61,${p.v})`; ctx.fillRect(p.x, p.y, 3, 3); return true; }
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r), a = p.v * .5;
      g.addColorStop(0, `rgba(255,${170 + p.v * 60 | 0},80,${a})`);
      g.addColorStop(.4, `rgba(255,${70 + p.v * 50 | 0},31,${a * .6})`);
      g.addColorStop(1, "rgba(110,20,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
      return true;
    });
    ctx.globalCompositeOperation = "source-over";
  };
}

/* ---------- Lógica del scroll ---------- */
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rango = (p, a, b) => lim((p - a) / (b - a));
const rebote = t => { const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;

function actualizarMenu(){
  const vh = innerHeight;
  PLATOS_MENU.forEach(pl => {
    const r = pl.sec.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    const p = sinMovimiento ? .7 : lim(-r.top / (r.height - vh));

    // a) capas: cae primero el pan de abajo y al final el de arriba
    const armado = rango(p, 0, TIEMPOS.armadoFin), total = pl.capas.length;
    pl.capas.forEach((el, i) => {
      const orden = total - 1 - i;
      const ini = (orden / total) * .9, t = rango(armado, ini, Math.min(1, ini + 1.6 / total));
      const dy = (1 - rebote(t)) * -110, rot = (1 - t) * (orden % 2 ? 8 : -8);
      el.style.transform = `translateY(${dy.toFixed(1)}vh) rotate(${rot.toFixed(2)}deg)`;
      el.style.opacity = t > 0 ? lim(t * 4) : 0;
    });

    // b) fuego
    pl.fuego.intensidad = rango(p, TIEMPOS.fuegoIni, TIEMPOS.fuegoFin) * (1 - rango(p, .86, .97));

    // c) texto y d) salida
    const tx = rango(p, TIEMPOS.textoIni, TIEMPOS.textoFin), salida = rango(p, TIEMPOS.salidaIni, 1);
    pl.texto.style.opacity = tx * (1 - salida);
    pl.texto.style.transform = `translateY(${(1 - tx) * 30 - salida * 40}px)`;
    pl.texto.style.pointerEvents = tx > .5 ? "auto" : "none";
    pl.visual.style.transform = `translateY(${-salida * 18}vh) scale(${1 - salida * .08})`;
    pl.visual.style.opacity = 1 - salida * .9;
  });
}
(function bucleMenu(){
  actualizarMenu();
  PLATOS_MENU.forEach(pl => pl.fuego.paso());
  requestAnimationFrame(bucleMenu);
})();

/* ---------- Botón ▶ Ver el menú ---------- */
const btnPlay = document.getElementById("menuPlay"), barraMenu = document.getElementById("menuBarra");
const ICONO_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg> <span>Ver el menú</span>';
const ICONO_PAUSA = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> <span>Pausa</span>';
btnPlay.innerHTML = ICONO_PLAY;
let reproduciendo = false, posMenu = 0, tPrevio = 0;

const inicioMenu = () => menuScroll.getBoundingClientRect().top + scrollY;
const finMenu = () => inicioMenu() + menuScroll.offsetHeight - innerHeight;

function iniciarMenu(){
  if (scrollY < inicioMenu() - 5 || scrollY >= finMenu() - 5) scrollTo({ top: inicioMenu(), behavior: "instant" });
  document.documentElement.style.scrollBehavior = "auto";
  posMenu = scrollY; tPrevio = 0; reproduciendo = true;
  btnPlay.innerHTML = ICONO_PAUSA; btnPlay.classList.add("on");
  requestAnimationFrame(avanzarMenu);
}
function detenerMenu(){
  reproduciendo = false; document.documentElement.style.scrollBehavior = "";
  btnPlay.innerHTML = ICONO_PLAY; btnPlay.classList.remove("on");
}
function avanzarMenu(t){
  if (!reproduciendo) return;
  if (tPrevio){
    const velocidad = (PLATOS_MENU[0].sec.offsetHeight - innerHeight) / SEGUNDOS_POR_PLATO;
    posMenu += velocidad * Math.min(.05, (t - tPrevio) / 1000);
    scrollTo({ top: posMenu, behavior: "instant" });
    if (posMenu >= finMenu()) return detenerMenu();
  }
  tPrevio = t; requestAnimationFrame(avanzarMenu);
}
btnPlay.addEventListener("click", () => reproduciendo ? detenerMenu() : iniciarMenu());
["wheel", "touchstart", "keydown"].forEach(ev => addEventListener(ev, () => reproduciendo && detenerMenu(), { passive: true }));
menuScroll.addEventListener("click", e => { if (reproduciendo && e.target.closest("a,button")) detenerMenu(); });

// el botón y la barra solo se ven mientras estás en la carta
addEventListener("scroll", () => {
  const ini = inicioMenu(), fin = finMenu();
  const dentro = scrollY > ini - innerHeight * .6 && scrollY < fin + innerHeight * .3;
  btnPlay.classList.toggle("visible", dentro || reproduciendo);
  barraMenu.style.opacity = dentro ? 1 : 0;
  barraMenu.style.width = lim((scrollY - ini) / (fin - ini)) * 100 + "%";
  // en celular, dentro de la carta y con el carrito vacío, la barra se esconde para no tapar los botones
  const bm = document.getElementById("barraMovil");
  if (bm) bm.classList.toggle("oculta", dentro && !(typeof unidades === "function" && unidades()));
}, { passive: true });

/* ============================================================
   Utilidades
   ============================================================ */
const COP = n => "$" + Math.round(n).toLocaleString("es-CO");
const precioBase = key => parseInt(String(BURGERS[key].price).replace(/\D/g, ""), 10);
const $ = id => document.getElementById(id);
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/* Hora actual en Colombia, sin importar la zona del celular */
function ahoraBogota(){ return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" })); }
const aMin = h => { const [a, b] = h.split(":"); return +a * 60 + +b; };
const hora12 = h => { let [a, b] = h.split(":").map(Number); const pm = a >= 12; a = a % 12 || 12;
  return `${a}${b ? ":" + String(b).padStart(2, "0") : ""} ${pm ? "p. m." : "a. m."}`; };

function estadoNegocio(){
  const d = ahoraBogota(), dia = d.getDay(), min = d.getHours() * 60 + d.getMinutes();
  const hoy = NEGOCIO.horario[dia];
  if (hoy && min >= aMin(hoy[0]) && min < aMin(hoy[1])) return { abierto: true, texto: `Abierto · cierra ${hora12(hoy[1])}` };
  for (let i = 0; i < 8; i++){
    const dd = (dia + i) % 7, h = NEGOCIO.horario[dd];
    if (!h) continue;
    if (i === 0 && min >= aMin(h[0])) continue;
    const cuando = i === 0 ? "hoy" : i === 1 ? "mañana" : DIAS[dd];
    return { abierto: false, texto: `Cerrado · abre ${cuando} ${hora12(h[0])}`, dia: dd, offset: i };
  }
  return { abierto: false, texto: "Cerrado" };
}

/* ============================================================
   Carrito (se guarda en el navegador para no perderlo)
   ============================================================ */
let carrito = [];
/* Precio de un producto calculado SIEMPRE desde config.js (no desde lo guardado) */
function precioRef(ref){
  if (!ref) return null;
  if (ref.t === "x"){ const a = NEGOCIO.acompanantes.find(x => x.id === ref.id); return a ? a.precio : null; }
  if (ref.t === "b" && BURGERS[ref.id]){
    const c = NEGOCIO.combos.find(x => x.id === ref.combo); if (!c) return null;
    let total = precioBase(ref.id) + c.precio;
    for (const id of ref.adic || []){ const a = NEGOCIO.adiciones.find(x => x.id === id); if (!a) return null; total += a.precio; }
    return total;
  }
  return null;
}
function detalleRef(ref){
  if (ref.t !== "b") return [];
  const c = NEGOCIO.combos.find(x => x.id === ref.combo);
  return [c && c.precio ? c.nombre + " (" + c.detalle.toLowerCase() + ")" : "", ...(ref.adic || []).map(id => "+ " + NEGOCIO.adiciones.find(a => a.id === id).nombre)].filter(Boolean);
}
try {
  const guardado = JSON.parse(localStorage.getItem("llama-carrito") || "[]");
  carrito = (Array.isArray(guardado) ? guardado : []).filter(i => i && precioRef(i.ref) !== null).slice(0, 40).map(i => ({
    ref: i.ref, clave: String(i.clave || ""), cant: Math.max(1, Math.min(20, Math.round(+i.cant) || 1)), nota: limpiar(i.nota),
    nombre: i.ref.t === "b" ? BURGERS[i.ref.id].name : NEGOCIO.acompanantes.find(a => a.id === i.ref.id).nombre,
    detalle: detalleRef(i.ref), unit: precioRef(i.ref)
  }));
} catch (e) { carrito = []; }
const guardar = () => { if (typeof idPedido !== "undefined" && carrito.length) idPedido = null; try { localStorage.setItem("llama-carrito", JSON.stringify(carrito)); } catch (e) {} };
const subtotal = () => carrito.reduce((t, i) => t + i.unit * i.cant, 0);
const unidades = () => carrito.reduce((t, i) => t + i.cant, 0);

function agregarItem(item){
  if (typeof ultimoEnvio !== "undefined") ultimoEnvio = null;
  const igual = carrito.find(i => i.clave === item.clave);
  if (igual) igual.cant += item.cant; else carrito.push(item);
  guardar(); pintarCarrito();
  const b = $("abrirCarrito"); b.classList.remove("salta"); void b.offsetWidth; b.classList.add("salta");
}

/* ---------- Ventana para personalizar la hamburguesa ---------- */
let platoActual = null;
function abrirPlato(key, cant = 1){
  if (typeof cocinaRemota !== "undefined" && cocinaRemota.agotados.includes(BURGERS[key].name)) { aviso(BURGERS[key].name + " está agotada por hoy."); return; }
  platoActual = key;
  const b = BURGERS[key];
  $("mpNombre").textContent = b.name;
  $("mpDesc").textContent = (typeof CARTA !== "undefined" && CARTA[key] ? CARTA[key].desc : b.tagline);
  $("mpCombos").innerHTML = NEGOCIO.combos.map((c, i) => `
    <label class="opcion"><input type="radio" name="mpCombo" value="${esc(c.id)}" ${i ? "" : "checked"}>
      <span class="txt">${esc(c.nombre)}${c.destacado ? '<span class="etiqueta-top">MÁS PEDIDO</span>' : ""}<small>${esc(c.detalle)}</small></span>
      <span class="val">${c.precio ? "+" + COP(c.precio) : COP(precioBase(key))}</span></label>`).join("");
  $("mpAdiciones").innerHTML = NEGOCIO.adiciones.map(a => `
    <label class="opcion"><input type="checkbox" value="${esc(a.id)}">
      <span class="txt">${esc(a.nombre)}</span><span class="val">+${COP(a.precio)}</span></label>`).join("");
  $("mpNota").value = ""; $("mpCant").textContent = cant;
  calcularPlato(); abrir("modalPlato");
}
function leerPlato(){
  const combo = NEGOCIO.combos.find(c => c.id === (document.querySelector('[name="mpCombo"]:checked') || {}).value) || NEGOCIO.combos[0];
  const adic = [...$("mpAdiciones").querySelectorAll("input:checked")].map(i => NEGOCIO.adiciones.find(a => a.id === i.value));
  const nota = limpiar($("mpNota").value), cant = +$("mpCant").textContent;
  const unit = precioBase(platoActual) + combo.precio + adic.reduce((t, a) => t + a.precio, 0);
  return { combo, adic, nota, cant, unit };
}
function calcularPlato(){ const p = leerPlato(); $("mpAgregar").textContent = `Agregar · ${COP(p.unit * p.cant)}`; }
$("modalPlato").addEventListener("change", calcularPlato);
$("modalPlato").querySelectorAll(".cant-m button").forEach(b => b.addEventListener("click", () => {
  $("mpCant").textContent = Math.max(1, Math.min(20, +$("mpCant").textContent + +b.dataset.d)); calcularPlato();
}));
$("mpAgregar").addEventListener("click", () => {
  const p = leerPlato(), b = BURGERS[platoActual];
  const detalle = [p.combo.precio ? p.combo.nombre + " (" + p.combo.detalle.toLowerCase() + ")" : "", ...p.adic.map(a => "+ " + a.nombre)].filter(Boolean);
  const ref = { t: "b", id: platoActual, combo: p.combo.id, adic: p.adic.map(a => a.id).sort() };
  agregarItem({ ref, clave: [platoActual, p.combo.id, ...ref.adic, p.nota].join("|"),
    nombre: b.name, detalle, nota: p.nota, unit: p.unit, cant: p.cant });
  $("mpAgregar").textContent = "✓ Agregado";
  cerrarTodo(false); setTimeout(() => abrir("carrito"), 250);
});

/* ---------- Acompañantes ---------- */
$("extrasGrid").innerHTML = NEGOCIO.acompanantes.map(a => `
  <div class="extra"><div><b>${esc(a.nombre)}</b><small>${esc(a.detalle)}</small><span class="val">${COP(a.precio)}</span></div>
  <button data-extra="${esc(a.id)}" aria-label="Agregar ${esc(a.nombre)}">+</button></div>`).join("");
$("extrasGrid").addEventListener("click", e => {
  const btn = e.target.closest("[data-extra]"); if (!btn || btn.disabled) return;
  const a = NEGOCIO.acompanantes.find(x => x.id === btn.dataset.extra);
  agregarItem({ ref: { t: "x", id: a.id }, clave: "extra|" + a.id, nombre: a.nombre, detalle: [], nota: "", unit: a.precio, cant: 1 });
  btn.textContent = "✓"; btn.classList.add("hecho"); aviso(a.nombre + " agregado a tu pedido");
  setTimeout(() => { btn.textContent = "+"; btn.classList.remove("hecho"); }, 900);
});

/* ---------- Pintar carrito ---------- */
/* ============================================================
   DOMICILIO POR KILÓMETRO
   1) El cliente da su ubicación (GPS) o la marca en el mapa.
   2) Se calcula la distancia por calles (servicio gratuito OSRM).
      Si ese servicio no responde, se usa la distancia en línea recta
      × 1,4 como aproximación.
   3) Costo = km redondeados hacia arriba × tarifa (con un mínimo).
   ============================================================ */
let ubicacion = null;   // { lat, lon }
let envioCalc = null;   // { km, costo, minutos, aprox, fuera }
try { const u = JSON.parse(localStorage.getItem("llama-ubicacion") || "null"); if (u && u.lat) ubicacion = u; } catch (e) {}

function lineaRecta(a, b){
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
async function distanciaKm(dest){
  const c = NEGOCIO.cocina;
  try {
    const ctrl = new AbortController(); setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${c.lon},${c.lat};${dest.lon},${dest.lat}?overview=false`, { signal: ctrl.signal });
    const j = await r.json();
    if (j.code === "Ok" && j.routes && j.routes[0]) return { km: j.routes[0].distance / 1000, aprox: false };
  } catch (e) {}
  return { km: lineaRecta(c, dest) * 1.4, aprox: true };
}
function tarifaPara(km){
  const kmCobro = Math.ceil(Math.round(km * 10) / 10);   // 6,03 km se muestra "6 km" y se cobra 6; 6,2 km se cobra 7
  const costo = Math.max(NEGOCIO.domicilioMinimo, kmCobro * NEGOCIO.tarifaKm);
  return { costo, minutos: Math.round(NEGOCIO.tiempoPreparacion + km * NEGOCIO.minutosPorKm), fuera: km > NEGOCIO.coberturaKm };
}
const kmTxt = km => km.toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " km";
function textoEnvio(e){
  if (e.fuera) return `<span class="mal">Estás a ${kmTxt(e.km)}.</span> Por ahora entregamos hasta ${NEGOCIO.coberturaKm} km. <a href="#" class="link-wa-lejos" style="color:var(--ember)">Escríbenos</a> y miramos cómo te llega.`;
  return `<span class="ok">✓ Llegamos.</span> Estás a <b>${kmTxt(e.km)}</b>${e.aprox ? " (aprox.)" : ""} · Domicilio <b>${COP(e.costo)}</b> · Llega en unos <b>${e.minutos}–${e.minutos + 10} min</b>`;
}
async function fijarUbicacion(u, desde){
  ubicacion = { lat: +u.lat.toFixed(6), lon: +u.lon.toFixed(6) };
  try { localStorage.setItem("llama-ubicacion", JSON.stringify(ubicacion)); } catch (e) {}
  $("resUbic").innerHTML = "Calculando la distancia…";
  const d = await distanciaKm(ubicacion);
  envioCalc = { km: d.km, aprox: d.aprox, ...tarifaPara(d.km) };
  $("resUbic").innerHTML = textoEnvio(envioCalc);
  if (desde !== "mapa" && mapa) ponerPin();
  pintarCarrito();
  return envioCalc;
}
function pedirGps(){
  return new Promise((ok, mal) => {
    if (!navigator.geolocation) return mal(new Error("Tu navegador no permite compartir la ubicación."));
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => mal(new Error("No pudimos leer tu ubicación. Revisa el permiso de ubicación o márcala en el mapa.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
}

/* ---------- Mapa (Leaflet + OpenStreetMap, se carga solo si se usa) ---------- */
let mapa = null, pinCliente = null;
function cargarLeaflet(){
  if (window.L) return Promise.resolve();
  return new Promise((ok, mal) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    css.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="; css.crossOrigin = "anonymous";
    document.head.appendChild(css);
    const js = document.createElement("script"); js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    js.integrity = "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="; js.crossOrigin = "anonymous";
    js.onload = ok; js.onerror = () => mal(new Error("No se pudo cargar el mapa.")); document.head.appendChild(js);
  });
}
async function abrirMapa(){
  const caja = $("mapa"); caja.classList.add("ver");
  try { await cargarLeaflet(); } catch (e) { caja.classList.remove("ver"); $("resUbic").textContent = e.message + " Usa el botón de ubicación."; return; }
  if (!mapa){
    const c = NEGOCIO.cocina;
    mapa = L.map(caja, { zoomControl: true, attributionControl: true }).setView([c.lat, c.lon], 14);
    // Mapas de OpenStreetMap: gratis y sin clave. Se oscurecen con CSS (.mapa .leaflet-tile-pane)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapa);
    L.marker([c.lat, c.lon], { icon: L.divIcon({ className: "", html: '<div class="pin-cocina" title="LLAMA° Burger"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(mapa);
    mapa.on("click", e => { ubicacion = { lat: e.latlng.lat, lon: e.latlng.lng }; ponerPin(); fijarUbicacion(ubicacion, "mapa"); });
    if (!ubicacion) $("resUbic").textContent = "Toca el mapa en el punto de entrega. Puedes arrastrar el pin para ajustarlo.";
  }
  setTimeout(() => mapa.invalidateSize(), 50);
  if (ubicacion) ponerPin();
}
function ponerPin(){
  if (!mapa || !ubicacion) return;
  const ll = [ubicacion.lat, ubicacion.lon];
  if (!pinCliente){
    pinCliente = L.marker(ll, { draggable: true, icon: L.divIcon({ className: "", html: '<div class="pin-cliente"></div>', iconSize: [26, 26], iconAnchor: [13, 26] }) }).addTo(mapa);
    pinCliente.on("dragend", () => { const p = pinCliente.getLatLng(); fijarUbicacion({ lat: p.lat, lon: p.lng }, "mapa"); });
  } else pinCliente.setLatLng(ll);
  mapa.fitBounds(L.latLngBounds([ll, [NEGOCIO.cocina.lat, NEGOCIO.cocina.lon]]).pad(.25), { maxZoom: 16 });
}
$("usarGps").addEventListener("click", async () => {
  $("resUbic").textContent = "Buscando tu ubicación…";
  try { const u = await pedirGps(); await fijarUbicacion(u); abrirMapa(); }
  catch (e) { $("resUbic").textContent = e.message; abrirMapa(); }
});
$("verMapa").addEventListener("click", abrirMapa);
document.addEventListener("click", e => {
  if (!e.target.closest(".link-wa-lejos")) return; e.preventDefault();
  window.open(waUrl("Hola, estoy a más de " + NEGOCIO.coberturaKm + " km. ¿Me pueden enviar un pedido?"), "_blank", "noopener");
});

/* Datos del envío en el formato que usa el carrito */
function zonaElegida(){
  if (!envioCalc || envioCalc.fuera) return null;
  return { nombre: $("fZona").value.trim() || "sin barrio", costo: envioCalc.costo, km: envioCalc.km, tiempo: `${envioCalc.minutos}–${envioCalc.minutos + 10} min` };
}
function pintarCarrito(){
  const n = unidades(), sub = subtotal(), z = zonaElegida();
  $("numCarrito").textContent = n;
  $("itemsCarrito").innerHTML = (!carrito.length && typeof ultimoEnvio !== "undefined" && ultimoEnvio) ? `
    <div class="vacio"><b>¡Pedido ${ultimoEnvio.id} listo! 🔥</b>
      Se abrió WhatsApp con tu pedido: <b style="display:inline;font-family:inherit;font-size:inherit;color:var(--gold)">tócale Enviar</b> para confirmarlo.<br><br>
      <a class="btn btn-fire btn-small" href="${esc(ultimoEnvio.enlace)}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp otra vez</a></div>`
    : carrito.length ? carrito.map((i, k) => `
    <div class="item">
      <div class="info"><b>${esc(i.nombre)}</b>${i.detalle.map(d => `<small>${esc(d)}</small>`).join("")}${i.nota ? `<small>Nota: ${esc(i.nota)}</small>` : ""}
        ${sugerirCombo(i) ? `<button class="btn-combo" data-combo="${k}">＋ Hazla combo con papas y gaseosa · ${COP(sugerirCombo(i).precio)}</button>` : ""}</div>
      <div class="der"><span class="precio-i">${COP(i.unit * i.cant)}</span>
        <div class="cant-m"><button data-k="${k}" data-d="-1" aria-label="Quitar uno">${i.cant > 1 ? "−" : "🗑"}</button><span>${i.cant}</span><button data-k="${k}" data-d="1" aria-label="Agregar uno">+</button></div>
      </div>
    </div>`).join("") : `<div class="vacio"><b>Tu pedido está vacío</b>Agrega una hamburguesa desde la carta.<br><br><a href="#menu" class="btn btn-fire btn-small" data-cerrar>Ver la carta</a></div>`;
  $("formPedido").style.display = carrito.length ? "" : "none";
  $("resumen").style.display = carrito.length ? "" : "none";
  $("enviarPedido").parentElement.style.display = carrito.length ? "" : "none";
  const dom = z ? z.costo : 0;
  $("resumen").innerHTML = `
    <div><span>Subtotal</span><span>${COP(sub)}</span></div>
    <div><span>Domicilio${z ? " · " + kmTxt(z.km) : ""}</span><span>${z ? COP(dom) : "Marca tu ubicación"}</span></div>
    <div class="total"><span>Total</span><span>${COP(sub + dom)}</span></div>`;
  const falta = NEGOCIO.pedidoMinimo - sub;
  $("avisoMinimo").hidden = !(carrito.length && falta > 0);
  $("avisoMinimo").textContent = `El pedido mínimo es ${COP(NEGOCIO.pedidoMinimo)}. Te faltan ${COP(falta)}.`;
  $("barraTxt").textContent = n ? `Ver mi pedido (${n})` : "Pedir ahora";
  $("barraTotal").textContent = n ? COP(sub + dom) : "";
  const est = estadoNegocio();
  $("carritoEstado").textContent = (typeof cocinaRemota !== "undefined" && cocinaRemota.pausa) ? "⏸ Cocina en pausa: no estamos recibiendo pedidos" : z ? `Llega en ${z.tiempo} aprox.` : est.texto;
}
/* Sugerencia de combo: solo para hamburguesas pedidas "solas" */
function sugerirCombo(i){
  if (!i.ref || i.ref.t !== "b" || i.ref.combo !== "sola") return null;
  return NEGOCIO.combos.find(c => c.destacado && c.precio > 0) || null;
}
$("itemsCarrito").addEventListener("click", e => {
  const bc = e.target.closest("[data-combo]");
  if (bc){
    const it = carrito[+bc.dataset.combo], combo = sugerirCombo(it); if (!combo) return;
    it.ref = { ...it.ref, combo: combo.id };
    it.unit = precioRef(it.ref); it.detalle = detalleRef(it.ref);
    it.clave = [it.ref.id, combo.id, ...it.ref.adic, it.nota].join("|");
    guardar(); pintarCarrito(); aviso("¡Listo! Quedó en combo 🔥"); return;
  }
  const b = e.target.closest("[data-k]"); if (!b) return;
  const it = carrito[+b.dataset.k]; it.cant += +b.dataset.d;
  if (it.cant <= 0) carrito.splice(+b.dataset.k, 1);
  guardar(); pintarCarrito();
});

/* ---------- Formulario ---------- */
$("fPago").innerHTML = NEGOCIO.pagos.map(p => `<option>${esc(p)}</option>`).join("");
const verCambio = () => $("cajaCambio").style.visibility = /efectivo/i.test($("fPago").value) ? "visible" : "hidden";
$("fPago").addEventListener("change", verCambio); verCambio();
$("fZona").addEventListener("input", pintarCarrito);

function opcionesCuando(){
  const est = estadoNegocio(), ops = [];
  if (est.abierto) ops.push("Lo antes posible");
  // franjas de 30 min dentro del horario de hoy (si queda tiempo) o del próximo día que abran
  const d = ahoraBogota();
  for (let off = 0; off < 7 && ops.length < 14; off++){
    const dd = (d.getDay() + off) % 7, h = NEGOCIO.horario[dd]; if (!h) continue;
    let ini = aMin(h[0]), fin = aMin(h[1]) - 30;
    if (off === 0){ const ya = d.getHours() * 60 + d.getMinutes() + 60; ini = Math.max(ini, Math.ceil(ya / 30) * 30); }
    const etiqueta = off === 0 ? "Hoy" : off === 1 ? "Mañana" : DIAS[dd][0].toUpperCase() + DIAS[dd].slice(1);
    for (let m = ini; m <= fin && ops.length < 14; m += 30)
      ops.push(`Programado: ${etiqueta} ${hora12(String(m / 60 | 0) + ":" + String(m % 60).padStart(2, "0"))}`);
    if (ops.length > (est.abierto ? 1 : 0)) break;
  }
  const actual = $("fCuando").value;
  $("fCuando").innerHTML = ops.map(o => `<option>${esc(o)}</option>`).join("");
  if (ops.includes(actual)) $("fCuando").value = actual;
}

// Recordar nombre y dirección para la próxima vez
try {
  const datos = JSON.parse(localStorage.getItem("llama-cliente") || "{}");
  ["fNombre", "fCel", "fZona", "fDir", "fDetalle", "fPago"].forEach(id => { if (datos[id]) $(id).value = datos[id]; });
  verCambio();
} catch (e) {}

$("enviarPedido").addEventListener("click", () => {
  const err = $("errorForm"), z = zonaElegida(), sub = subtotal();
  const faltan = [];
  // Limpia lo escrito por el cliente antes de usarlo
  [["fNombre", 60], ["fZona", 60], ["fDir", 120], ["fDetalle", 140]].forEach(([id, max]) => { $(id).value = limpiar($(id).value, max); });
  $("fCambio").value = $("fCambio").value.replace(/\D/g, "").slice(0, 9);
  if ($("fNombre").value.length < 2) faltan.push("tu nombre");
  const cel = $("fCel").value.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "");
  if (!/^3\d{9}$/.test(cel)) faltan.push("un celular válido (10 dígitos)");
  if (!envioCalc) faltan.push("tu ubicación (botón 📍)");
  if (!$("fZona").value.trim()) faltan.push("tu barrio");
  if ($("fDir").value.trim().length < 5) faltan.push("la dirección");
  if (faltan.length){ err.textContent = "Falta " + faltan.join(", ") + "."; marcarCampos(); return; }
  if (envioCalc.fuera){ err.innerHTML = textoEnvio(envioCalc); return; }
  if (sub < NEGOCIO.pedidoMinimo){ err.textContent = `El pedido mínimo es ${COP(NEGOCIO.pedidoMinimo)}.`; return; }
  if (cocinaRemota.pausa){ err.textContent = "En este momento la cocina está en pausa y no estamos recibiendo pedidos. Intenta en un rato."; return; }
  const sinStock = carrito.filter(i => cocinaRemota.agotados.includes(i.nombre)).map(i => i.nombre);
  if (sinStock.length){ err.textContent = "Se agotó: " + sinStock.join(", ") + ". Quítalo del pedido para continuar."; return; }
  err.textContent = "";
  try { localStorage.setItem("llama-cliente", JSON.stringify(Object.fromEntries(["fNombre", "fCel", "fZona", "fDir", "fDetalle", "fPago"].map(id => [id, $(id).value])))); } catch (e) {}

  const linea = "--------------------";
  const items = carrito.map(i => {
    let t = `${i.cant}x ${i.nombre} — ${COP(i.unit * i.cant)}`;
    i.detalle.forEach(d => t += `\n   ${d}`);
    if (i.nota) t += `\n   Nota: ${i.nota}`;
    return t;
  }).join("\n");
  const pago = $("fPago").value + (/efectivo/i.test($("fPago").value) && $("fCambio").value.trim() ? ` (paga con ${COP(+$("fCambio").value.replace(/\D/g, ""))})` : "");
  if (!idPedido) idPedido = nuevoId();
  const msg = `*NUEVO PEDIDO ${idPedido} · LLAMA° Burger*\n${linea}\n${items}\n${linea}\n` +
    `Subtotal: ${COP(sub)}\nDomicilio (${kmTxt(z.km)}${envioCalc.aprox ? " aprox." : ""}): ${COP(z.costo)}\n*TOTAL: ${COP(sub + z.costo)}*\n${linea}\n` +
    `Nombre: ${$("fNombre").value.trim()}\nCelular: ${cel}\nDirección: ${$("fDir").value.trim()}, ${z.nombre}` +
    ($("fDetalle").value.trim() ? `\nIndicaciones: ${$("fDetalle").value.trim()}` : "") +
    `\nUbicación: https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}` +
    `\nPago: ${pago}\nEntrega: ${$("fCuando").value}` + (ORIGEN ? `\nVengo de: ${ORIGEN}` : "");
  const enlaceWa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  guardarEnSheets({
    id: idPedido, cliente: $("fNombre").value.trim(), celular: cel, barrio: z.nombre, direccion: $("fDir").value.trim(),
    indicaciones: $("fDetalle").value.trim(), ubicacion: `https://maps.google.com/?q=${ubicacion.lat},${ubicacion.lon}`,
    km: Math.round(z.km * 10) / 10, subtotal: sub, domicilio: z.costo, total: sub + z.costo, pago, entrega: $("fCuando").value,
    origen: ORIGEN, web: $("fWeb").value,
    items: carrito.map(i => ({ nombre: i.nombre, cant: i.cant, unit: i.unit, detalle: i.detalle, nota: i.nota, ref: i.ref }))
  });
  window.open(enlaceWa, "_blank", "noopener");
  ultimoEnvio = { id: idPedido, enlace: enlaceWa };
  carrito = []; guardar(); pintarCarrito();
});

/* ============================================================
   CONEXIÓN CON GOOGLE SHEETS (panel administrativo)
   ============================================================ */
let idPedido = null, ultimoEnvio = null, cocinaRemota = { pausa: false, agotados: [] };
const conSheets = () => NEGOCIO.apiUrl && /^https?:\/\//.test(NEGOCIO.apiUrl);
function nuevoId(){
  const d = ahoraBogota(), r = Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, "X").padEnd(4, "X");
  return `LL-${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${r}`;
}
function guardarEnSheets(pedido){
  if (!conSheets()) return;
  // "no-cors" + "keepalive": el pedido se guarda aunque el celular salte de inmediato a WhatsApp
  try { fetch(NEGOCIO.apiUrl, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ accion: "nuevoPedido", pedido }) }); } catch (e) {}
}
async function leerCocina(){
  if (!conSheets()) return;
  try {
    const r = await fetch(NEGOCIO.apiUrl + "?accion=publico"), j = await r.json();
    if (!j.ok) return;
    cocinaRemota = { pausa: !!j.pausa, agotados: Array.isArray(j.agotados) ? j.agotados : [] };
    aplicarCocina();
  } catch (e) {}
}
function aplicarCocina(){
  const ago = n => cocinaRemota.agotados.includes(n);
  PLATOS_MENU.forEach((pl, i) => {
    const nombre = Object.values(BURGERS)[i].name, b = pl.sec.querySelector(".pedir");
    b.disabled = ago(nombre); b.textContent = ago(nombre) ? "Agotada por hoy" : "Agregar al pedido";
    b.style.opacity = ago(nombre) ? .5 : "";
  });
  document.querySelectorAll("[data-extra]").forEach(b => {
    const a = NEGOCIO.acompanantes.find(x => x.id === b.dataset.extra), off = a && ago(a.nombre);
    b.disabled = off; b.style.opacity = off ? .35 : ""; b.title = off ? "Agotado" : "";
    b.closest(".extra").style.opacity = off ? .6 : "";
  });
  pintarEstado(); pintarCarrito();
}
leerCocina(); setInterval(leerCocina, 120000);

/* ---------- Abrir y cerrar ventanas ---------- */
let focoPrevio = null, ventanaAbierta = null;
function abrir(id){
  if (id === "carrito"){ opcionesCuando(); pintarCarrito(); }
  if (!document.activeElement.closest("#modalPlato,#carrito")) focoPrevio = document.activeElement;
  const el = $(id); el.hidden = false; void el.offsetWidth;   // permite la transición de entrada
  el.classList.add("ver"); $("capaOscura").classList.add("ver");
  document.body.style.overflow = "hidden"; ventanaAbierta = el;
  setTimeout(() => el.focus({ preventScroll: true }), 60);
  if (typeof reproduciendo !== "undefined" && reproduciendo) detenerMenu();
}
function cerrarTodo(devolverFoco = true){
  ["modalPlato", "carrito"].forEach(id => {
    const el = $(id); if (!el.classList.contains("ver")) return;
    el.classList.remove("ver"); setTimeout(() => { if (!el.classList.contains("ver")) el.hidden = true; }, 320);
  });
  $("capaOscura").classList.remove("ver"); document.body.style.overflow = ""; ventanaAbierta = null;
  if (devolverFoco && focoPrevio && focoPrevio.focus) focoPrevio.focus({ preventScroll: true });
}
/* Mantiene el foco del teclado dentro de la ventana abierta */
addEventListener("keydown", e => {
  if (e.key !== "Tab" || !ventanaAbierta) return;
  const f = [...ventanaAbierta.querySelectorAll('button:not([disabled]),a[href],input:not([tabindex="-1"]),select,textarea')].filter(x => x.offsetParent !== null);
  if (!f.length) return;
  const pri = f[0], ult = f[f.length - 1];
  if (e.shiftKey && document.activeElement === pri){ e.preventDefault(); ult.focus(); }
  else if (!e.shiftKey && document.activeElement === ult){ e.preventDefault(); pri.focus(); }
});
$("capaOscura").addEventListener("click", cerrarTodo);
document.querySelectorAll("[data-cerrar]").forEach(b => b.addEventListener("click", cerrarTodo));
$("itemsCarrito").addEventListener("click", e => { if (e.target.closest("[data-cerrar]")) cerrarTodo(); });
addEventListener("keydown", e => { if (e.key === "Escape") cerrarTodo(); });
$("abrirCarrito").addEventListener("click", () => abrir("carrito"));
$("barraMovil").addEventListener("click", () => unidades() ? abrir("carrito") : $("menu").scrollIntoView({ behavior: "smooth" }));

/* ---------- Domicilios y horario en la página ---------- */
$("datosDom").innerHTML = `
  <span>Tarifa: <b>${COP(NEGOCIO.tarifaKm)} por km</b></span>
  <span>Domicilio mínimo: <b>${COP(NEGOCIO.domicilioMinimo)}</b></span>
  <span>Cobertura: <b>hasta ${NEGOCIO.coberturaKm} km</b></span>
  <span>Pedido mínimo: <b>${COP(NEGOCIO.pedidoMinimo)}</b></span>
  <span>Preparación: <b>${NEGOCIO.tiempoPreparacion} min</b></span>
  <span>Pagos: <b>${NEGOCIO.pagos.join(", ")}</b></span>`;
$("tablaTarifas").innerHTML = [1, 2, 3, 5, 7, NEGOCIO.coberturaKm].filter((v, i, a) => a.indexOf(v) === i && v <= NEGOCIO.coberturaKm)
  .map(km => `<div class="tarifa"><b>${km} km</b><span>${COP(tarifaPara(km).costo)}</span></div>`).join("");
$("calcularAqui").addEventListener("click", async () => {
  $("resCalc").textContent = "Buscando tu ubicación…";
  try { const u = await pedirGps(); $("resCalc").textContent = "Calculando…"; const e = await fijarUbicacion(u); $("resCalc").innerHTML = textoEnvio(e); }
  catch (e) { $("resCalc").textContent = e.message; }
});
$("preguntarZona").href = waUrl("Hola, ¿hacen domicilios a mi barrio? Estoy en: ");

// El horario de "Nosotros" sale de NEGOCIO.horario, así no hay que cambiarlo en dos sitios
(function(){
  const lista = document.querySelector(".hours-list"); if (!lista) return;
  const grupos = [];
  [2, 3, 4, 5, 6, 0, 1].forEach(d => {
    const h = NEGOCIO.horario[d], txt = h ? `${hora12(h[0])} – ${hora12(h[1])}` : "Cerrado";
    const ult = grupos[grupos.length - 1];
    if (ult && ult.txt === txt && ult.fin === (d + 6) % 7) { ult.fin = d; } else grupos.push({ ini: d, fin: d, txt });
  });
  const nom = d => DIAS[d][0].toUpperCase() + DIAS[d].slice(1);
  lista.innerHTML = grupos.map(g => `<li><span>${g.ini === g.fin ? nom(g.ini) : (g.fin === (g.ini + 1) % 7 ? nom(g.ini) + " y " + DIAS[g.fin] : nom(g.ini) + " a " + DIAS[g.fin])}</span><span>${g.txt}</span></li>`).join("");
})();

function pintarEstado(){
  const el = $("estadoLocal");
  if (typeof cocinaRemota !== "undefined" && cocinaRemota.pausa){ el.classList.remove("abierto"); el.querySelector("span").textContent = "En pausa · no recibimos pedidos"; return; }
  const e = estadoNegocio();
  el.classList.toggle("abierto", e.abierto);
  el.querySelector("span").innerHTML = e.abierto ? e.texto.replace("Abierto", "<b>Abierto</b>") : e.texto;
}
pintarEstado(); setInterval(pintarEstado, 60000);
if (ubicacion) fijarUbicacion(ubicacion, "inicio");
pintarCarrito();

/* ============================================================
   Contenido que sale de config.js
   ============================================================ */
/* Números de la página (FAQ, hero…) siempre iguales a la configuración */
(function(){
  const combo = NEGOCIO.combos.find(c => c.destacado && c.precio > 0);
  const pagos = NEGOCIO.pagos.length > 1 ? NEGOCIO.pagos.slice(0, -1).join(", ") + " y " + NEGOCIO.pagos.slice(-1) : NEGOCIO.pagos.join("");
  const valores = {
    tiempoPreparacion: NEGOCIO.tiempoPreparacion, coberturaKm: NEGOCIO.coberturaKm,
    tarifaKm: COP(NEGOCIO.tarifaKm), domicilioMinimo: COP(NEGOCIO.domicilioMinimo), pedidoMinimo: COP(NEGOCIO.pedidoMinimo),
    tiempoTotal: `${NEGOCIO.tiempoPreparacion + 5}–${NEGOCIO.tiempoPreparacion + 25} min`,
    precioCombo: combo ? COP(combo.precio) : "", pagos
  };
  document.querySelectorAll("[data-cfg]").forEach(el => { const v = valores[el.dataset.cfg]; if (v !== undefined && v !== "") el.textContent = v; });
})();

/* Enlaces genéricos a WhatsApp: <a data-wa="mensaje"> */
document.querySelectorAll("[data-wa]").forEach(a => { a.href = waUrl(a.dataset.wa); });

/* Redes sociales (solo las que tengan enlace en config.js) */
(function(){
  const ICONOS = {
    whatsapp: '<path d="M20.5 3.5A11 11 0 0 0 3 17.6L2 22l4.5-1.2A11 11 0 1 0 20.5 3.5Zm-8.4 16.8a9.1 9.1 0 0 1-4.6-1.2l-.3-.2-3.1.8.8-3-.2-.3a9.2 9.2 0 1 1 7.4 3.9Zm5-6.9c-.3-.1-1.6-.8-1.8-.9-.2-.1-.4-.1-.6.1s-.7.9-.9 1.1-.3.2-.6.1a7.4 7.4 0 0 1-3.6-3.2c-.3-.5.3-.5.8-1.6a.5.5 0 0 0 0-.5c-.1-.1-.6-1.4-.8-2-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3 1 2.6 1.1 2.8.1.2 2 3 4.8 4.2a5.6 5.6 0 0 0 3.5.7 3 3 0 0 0 2-1.4 2.4 2.4 0 0 0 .2-1.4c-.1-.1-.3-.2-.6-.3Z"/>',
    instagram: '<path d="M12 2.2c2.7 0 3 0 4 .1 1.1 0 1.8.2 2.4.4a5 5 0 0 1 2.9 2.9c.2.6.4 1.3.4 2.4.1 1 .1 1.3.1 4s0 3-.1 4c0 1.1-.2 1.8-.4 2.4a5 5 0 0 1-2.9 2.9c-.6.2-1.3.4-2.4.4-1 .1-1.3.1-4 .1s-3 0-4-.1c-1.1 0-1.8-.2-2.4-.4a5 5 0 0 1-2.9-2.9c-.2-.6-.4-1.3-.4-2.4-.1-1-.1-1.3-.1-4s0-3 .1-4c0-1.1.2-1.8.4-2.4a5 5 0 0 1 2.9-2.9c.6-.2 1.3-.4 2.4-.4 1-.1 1.3-.1 4-.1Zm0 4.9a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.1 3.1 0 1 0 0 6.3 3.1 3.1 0 0 0 0-6.3Zm5.2-2a1.2 1.2 0 1 1-2.3 0 1.2 1.2 0 0 1 2.3 0Z"/>',
    facebook: '<path d="M13.5 22v-8.1h2.7l.4-3.2h-3.1V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1A21 21 0 0 0 14.3 4c-2.5 0-4.3 1.6-4.3 4.4v2.3H7.3v3.2h2.7V22h3.5Z"/>',
    tiktok: '<path d="M16.6 2h-3.3v13.3a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.3 6.3 0 1 0 5.3 6.2V8.6a7.9 7.9 0 0 0 4.4 1.3V6.6a4.4 4.4 0 0 1-4.4-4.6Z"/>'
  };
  const redes = [["whatsapp", waUrl("Hola LLAMA°, quiero hacer un pedido")], ...Object.entries(REDES).filter(([, u]) => /^https:\/\//.test(u))];
  $("redes").innerHTML = redes.map(([red, url]) =>
    `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${red[0].toUpperCase() + red.slice(1)} de LLAMA° Burger"><svg aria-hidden="true" viewBox="0 0 24 24">${ICONOS[red] || ""}</svg></a>`).join("");
})();

/* Reseñas reales (la sección solo aparece si hay alguna en config.js) */
(function(){
  if (!Array.isArray(RESENAS) || !RESENAS.length) return;
  $("resenasGrid").innerHTML = RESENAS.slice(0, 6).map(r => {
    const n = Math.max(1, Math.min(5, Math.round(+r.estrellas) || 5));
    return `<figure class="resena"><div class="estrellas" aria-label="${n} de 5 estrellas">${"★".repeat(n)}${"☆".repeat(5 - n)}</div>
      <blockquote>${esc(r.texto)}</blockquote><figcaption><b>${esc(r.nombre)}</b>${r.barrio ? " · " + esc(r.barrio) : ""}</figcaption></figure>`;
  }).join("");
  $("resenas").hidden = false;
})();

/* Aviso flotante breve */
let tAviso;
function aviso(texto){
  let t = $("aviso");
  if (!t){ t = document.createElement("div"); t.id = "aviso"; t.className = "aviso-flotante"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = texto; t.classList.add("ver");
  clearTimeout(tAviso); tAviso = setTimeout(() => t.classList.remove("ver"), 2600);
}

/* Marca en rojo los campos vacíos del formulario */
function marcarCampos(){
  [["fNombre", v => v.length >= 2], ["fCel", v => /^3\d{9}$/.test(v.replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, ""))], ["fZona", v => !!v], ["fDir", v => v.length >= 5]]
    .forEach(([id, ok]) => { const el = $(id), mal = !ok(el.value.trim()); el.setAttribute("aria-invalid", mal); });
  const primero = document.querySelector('.form-pedido [aria-invalid="true"]'); if (primero) primero.focus();
}
document.querySelectorAll(".form-pedido .campo").forEach(el => el.addEventListener("input", () => el.removeAttribute("aria-invalid")));

// Render inicial
renderBurger("especial");
