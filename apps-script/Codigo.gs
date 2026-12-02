/**
 * ============================================================
 *  LLAMA° Burger — Conexión con Google Sheets (Apps Script) · v2 segura
 * ============================================================
 *  Este código vive dentro de tu Google Sheets
 *  (Extensiones → Apps Script). Hace cuatro cosas:
 *   1. Recibe los pedidos de la página web y los guarda en la hoja "Pedidos".
 *   2. Revisa cada pedido contra TU catálogo de precios: si alguien manipula
 *      el precio desde el navegador, el pedido se marca con una ALERTA.
 *   3. Le entrega al panel la lista de pedidos (solo con la clave).
 *   4. Guarda el estado de la cocina: pausada o no, y los productos agotados.
 *
 *  La CLAVE del panel NO va en este código. Se configura una sola vez
 *  ejecutando la función configurarClave() (ver la guía).
 * ============================================================
 */

/* ============================================================
   ⚙️ CATÁLOGO — debe tener los MISMOS precios que js/config.js
   Si cambias un precio en la página, cámbialo también aquí.
   Si no coinciden, los pedidos llegan con alerta "Precio no coincide".
   ============================================================ */
const CATALOGO = {
  hamburguesas: {
    especial: { nombre: 'Especial de la Casa', precio: 20000 },
    doble:    { nombre: 'Doble Carne',         precio: 20000 }
  },
  combos:       { sola: 0, combo: 7000 },
  adiciones:    { carne: 6000, tocino: 3000, queso: 2000, salsa: 1500 },
  acompanantes: { 'papas': 6000, 'papas-tocino': 12000, 'gaseosa': 3500, 'limonada': 5000, 'brownie': 6000 },
  pedidoMinimo: 20000,
  tarifaKm: 2000,
  domicilioMinimo: 4000,
  coberturaKm: 10,
  cocina: { lat: 6.193139568134018, lon: -75.58894185769073 }
};

/* Límites contra pedidos basura */
const LIMITE_POR_CELULAR = 3;     // pedidos del mismo celular cada 15 minutos
const LIMITE_GLOBAL = 40;         // pedidos en total cada 10 minutos
const MAX_INTENTOS_CLAVE = 20;    // intentos fallidos de clave antes de bloquear 15 minutos

const HOJA_PEDIDOS = 'Pedidos';
const ESTADOS = ['Nuevo', 'En preparación', 'En camino', 'Entregado', 'Cancelado'];
const COLUMNAS = [
  'ID', 'Fecha', 'Hora', 'Estado', 'Cliente', 'Barrio', 'Dirección', 'Indicaciones',
  'Ubicación', 'Km', 'Productos', 'Subtotal', 'Domicilio', 'Total', 'Pago', 'Entrega',
  'Items (JSON)', 'Actualizado', 'Celular', 'Origen', 'Alerta'
];
const ZONA = 'America/Bogota';

/* ---------- Ejecuta esta función UNA vez para crear tu clave ---------- */
function configurarClave() {
  const clave = 'CAMBIA-ESTA-CLAVE';   // ← escribe aquí tu clave y ejecuta la función
  if (/^CAMBIA/.test(clave) || clave.length < 10) {   // (no cambies esta línea)
    throw new Error('Escribe una clave de al menos 10 caracteres en la línea de arriba (letras, números y un símbolo).');
  }
  PropertiesService.getScriptProperties().setProperty('CLAVE_PANEL', clave);
  prepararHoja_();
  Logger.log('Listo: clave guardada y hoja "Pedidos" preparada. Ya puedes borrar la clave de la línea de arriba.');
}

/* ---------- Clave del DOMICILIARIO (solo ve y entrega pedidos) ---------- */
function configurarClaveDomiciliario() {
  const clave = 'CAMBIA-CLAVE-DOMI';   // ← escribe aquí la clave del domiciliario y ejecuta la función
  if (/^CAMBIA/.test(clave) || clave.length < 8) {   // (no cambies esta línea)
    throw new Error('Escribe una clave de al menos 8 caracteres en la línea de arriba.');
  }
  PropertiesService.getScriptProperties().setProperty('CLAVE_DOMI', clave);
  Logger.log('Listo: clave del domiciliario guardada. Ya puedes borrarla de la línea de arriba.');
}

/* ============================================================
   Entradas de la web app
   ============================================================ */
function doGet(e) {
  const accion = (e && e.parameter && e.parameter.accion) || 'publico';
  if (accion === 'publico') return json_(estadoPublico_());
  return json_({ ok: false, error: 'Acción no válida' });
}

function doPost(e) {
  let datos;
  try {
    if (!e || !e.postData || e.postData.contents.length > 60000) throw new Error();
    datos = JSON.parse(e.postData.contents);
    if (!datos || typeof datos !== 'object') throw new Error();
  } catch (err) { return json_({ ok: false, error: 'Datos inválidos' }); }

  try {
    switch (datos.accion) {
      case 'nuevoPedido':   return json_(nuevoPedido_(datos.pedido));
      case 'login':         return json_(conClave_(datos, () => ({ ok: true }), datos.rol === 'domi'));
      case 'listar':        return json_(conClave_(datos, () => listar_(rango_(datos.dias, 1, 60, 2))));
      case 'cambiarEstado': return json_(conClave_(datos, () => cambiarEstado_(datos.id, datos.estado), ['En camino', 'Entregado']));
      case 'listarRuta':    return json_(conClave_(datos, () => listarRuta_(), true));
      case 'resumen':       return json_(conClave_(datos, () => resumen_(rango_(datos.dias, 1, 365, 30))));
      case 'guardarCocina': return json_(conClave_(datos, () => guardarCocina_(datos.pausa, datos.agotados)));
      default:              return json_({ ok: false, error: 'Acción no válida' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err).slice(0, 200) });
  }
}

/* ============================================================
   Acciones
   ============================================================ */
function nuevoPedido_(p) {
  if (!p || typeof p !== 'object') throw new Error('Pedido vacío');
  // Campo trampa: los humanos no lo ven; si viene lleno, es un robot. Respondemos "ok" sin guardar.
  if (p.web) return { ok: true };
  if (!p.id || !/^LL-[A-Z0-9-]{4,20}$/.test(String(p.id))) throw new Error('ID inválido');
  if (!Array.isArray(p.items) || !p.items.length || p.items.length > 40) throw new Error('Pedido sin productos');

  const celular = String(p.celular || '').replace(/\D/g, '').slice(-10);
  if (!/^3\d{9}$/.test(celular)) throw new Error('Celular inválido');
  if (!limiteOk_('cel_' + celular, LIMITE_POR_CELULAR, 900) || !limiteOk_('global', LIMITE_GLOBAL, 600)) {
    throw new Error('Demasiados pedidos seguidos. Escríbenos por WhatsApp.');
  }

  const items = p.items.map(i => ({
    nombre: texto_(i && i.nombre, 80), cant: entero_(i && i.cant, 1, 50), unit: entero_(i && i.unit, 0, 500000),
    detalle: texto_(((i && i.detalle) || []).join(' · '), 200), nota: texto_(i && i.nota, 140),
    ref: (i && i.ref && typeof i.ref === 'object') ? i.ref : null
  }));
  const ubic = ubicacionSegura_(p.ubicacion);
  const alertas = revisarPedido_(p, items, ubic);
  const productos = items.map(i => `${i.cant}x ${i.nombre}${i.detalle ? ' (' + i.detalle + ')' : ''}${i.nota ? ' — Nota: ' + i.nota : ''}`).join('\n');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hoja = prepararHoja_();
    // Evita guardar el mismo pedido dos veces (si el cliente toca el botón de nuevo)
    const ids = hoja.getRange(2, 1, Math.max(1, hoja.getLastRow() - 1), 1).getValues().flat();
    if (ids.indexOf(p.id) !== -1) return { ok: true, id: p.id, repetido: true };

    const ahora = new Date();
    hoja.appendRow([
      p.id,
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd'),
      Utilities.formatDate(ahora, ZONA, 'HH:mm'),
      'Nuevo',
      texto_(p.cliente, 60), texto_(p.barrio, 60), texto_(p.direccion, 120), texto_(p.indicaciones, 140),
      ubic ? ubic.url : '', Math.min(100, Math.max(0, Math.round((Number(p.km) || 0) * 10) / 10)),
      seguro_(productos.slice(0, 2000)), entero_(p.subtotal, 0, 5e6), entero_(p.domicilio, 0, 5e5), entero_(p.total, 0, 6e6),
      texto_(p.pago, 60), texto_(p.entrega, 60),
      JSON.stringify(items.map(i => ({ nombre: i.nombre, cant: i.cant, unit: i.unit, detalle: i.detalle, nota: i.nota }))).slice(0, 45000),
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd HH:mm'),
      "'" + celular,
      texto_(p.origen, 30),
      seguro_(alertas.join(' · ').slice(0, 300))
    ]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, id: p.id };
}

/* Compara lo que mandó el navegador con TU catálogo. No rechaza el pedido:
   lo guarda con una alerta para que lo revises antes de prepararlo. */
function revisarPedido_(p, items, ubic) {
  const alertas = [];
  let subtotal = 0;
  items.forEach(i => {
    const esperado = precioCatalogo_(i.ref);
    if (esperado === null) { alertas.push('Producto desconocido: ' + i.nombre); return; }
    subtotal += esperado * i.cant;
    if (esperado !== i.unit) alertas.push(`Precio no coincide en ${i.nombre} (web ${i.unit}, catálogo ${esperado})`);
  });
  const sub = entero_(p.subtotal, 0, 5e6), dom = entero_(p.domicilio, 0, 5e5), tot = entero_(p.total, 0, 6e6);
  if (!alertas.length && sub !== subtotal) alertas.push(`Subtotal no coincide (web ${sub}, catálogo ${subtotal})`);
  if (tot !== sub + dom) alertas.push('El total no suma bien');
  if (subtotal < CATALOGO.pedidoMinimo) alertas.push('Por debajo del pedido mínimo');
  if (!ubic) {
    alertas.push('Sin ubicación válida');
  } else {
    // La distancia por calles nunca es menor que la línea recta
    const recta = distanciaKm_(CATALOGO.cocina, ubic);
    if (recta > CATALOGO.coberturaKm) alertas.push(`Fuera de cobertura (${recta.toFixed(1)} km en línea recta)`);
    const minimo = Math.max(CATALOGO.domicilioMinimo, Math.floor(recta) * CATALOGO.tarifaKm);
    if (dom < minimo) alertas.push(`Domicilio muy bajo (web ${dom}, mínimo ${minimo})`);
  }
  return alertas;
}

function precioCatalogo_(ref) {
  if (!ref) return null;
  if (ref.t === 'x') {
    const v = CATALOGO.acompanantes[String(ref.id)];
    return typeof v === 'number' ? v : null;
  }
  if (ref.t === 'b') {
    const h = CATALOGO.hamburguesas[String(ref.id)], c = CATALOGO.combos[String(ref.combo || 'sola')];
    if (!h || typeof c !== 'number') return null;
    let total = h.precio + c;
    const adic = Array.isArray(ref.adic) ? ref.adic.slice(0, 10) : [];
    for (let k = 0; k < adic.length; k++) {
      const a = CATALOGO.adiciones[String(adic[k])];
      if (typeof a !== 'number') return null;
      total += a;
    }
    return total;
  }
  return null;
}

function listar_(dias) {
  const hoja = prepararHoja_();
  const filas = hoja.getLastRow() - 1;
  if (filas < 1) return { ok: true, pedidos: [], cocina: estadoPublico_() };
  const desde = Utilities.formatDate(new Date(Date.now() - (dias - 1) * 864e5), ZONA, 'yyyy-MM-dd');
  const valores = hoja.getRange(2, 1, filas, COLUMNAS.length).getDisplayValues();
  const pedidos = valores
    .filter(f => f[0] && f[1] >= desde)
    .map(f => ({
      id: f[0], fecha: f[1], hora: f[2], estado: f[3], cliente: f[4], barrio: f[5], direccion: f[6],
      indicaciones: f[7], ubicacion: f[8], km: f[9], productos: f[10],
      subtotal: Number(String(f[11]).replace(/\D/g, '')), domicilio: Number(String(f[12]).replace(/\D/g, '')),
      total: Number(String(f[13]).replace(/\D/g, '')), pago: f[14], entrega: f[15], celular: f[18],
      origen: f[19] || '', alerta: f[20] || ''
    }))
    .reverse();
  return { ok: true, pedidos, cocina: estadoPublico_() };
}

// Pedidos que le interesan al domiciliario: en cocina y en camino (datos mínimos)
function listarRuta_() {
  const todos = listar_(2).pedidos.filter(p => p.estado === 'En preparación' || p.estado === 'En camino');
  return { ok: true, pedidos: todos.map(p => ({
    id: p.id, fecha: p.fecha, hora: p.hora, estado: p.estado, cliente: p.cliente, celular: p.celular,
    barrio: p.barrio, direccion: p.direccion, indicaciones: p.indicaciones, ubicacion: p.ubicacion,
    km: p.km, total: p.total, pago: p.pago, entrega: p.entrega, productos: p.productos
  })) };
}

function cambiarEstado_(id, estado) {
  if (ESTADOS.indexOf(estado) === -1) throw new Error('Estado no válido');
  if (!/^LL-[A-Z0-9-]{4,20}$/.test(String(id))) throw new Error('ID inválido');
  const hoja = prepararHoja_();
  const ids = hoja.getRange(2, 1, Math.max(1, hoja.getLastRow() - 1), 1).getValues().flat();
  const i = ids.indexOf(id);
  if (i === -1) throw new Error('No encontré el pedido ' + id);
  hoja.getRange(i + 2, 4).setValue(estado);
  hoja.getRange(i + 2, 18).setValue(Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm'));
  return { ok: true };
}

function resumen_(dias) {
  const hoja = prepararHoja_();
  const filas = hoja.getLastRow() - 1;
  const hoy = Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd');
  const desde = Utilities.formatDate(new Date(Date.now() - (dias - 1) * 864e5), ZONA, 'yyyy-MM-dd');
  const porDia = {}, productos = {}, porHora = {}, porOrigen = {};
  let hoyVentas = 0, hoyPedidos = 0, ventas = 0, pedidos = 0, domicilios = 0;
  if (filas > 0) {
    hoja.getRange(2, 1, filas, COLUMNAS.length).getValues().forEach(f => {
      const fecha = f[1] instanceof Date ? Utilities.formatDate(f[1], ZONA, 'yyyy-MM-dd') : String(f[1]);
      if (!f[0] || fecha < desde || f[3] === 'Cancelado') return;
      const sub = Number(f[11]) || 0;
      ventas += sub; pedidos++; domicilios += Number(f[12]) || 0;
      if (fecha === hoy) { hoyVentas += sub; hoyPedidos++; }
      porDia[fecha] = (porDia[fecha] || 0) + sub;
      const hora = String(f[2] instanceof Date ? Utilities.formatDate(f[2], ZONA, 'HH') : f[2]).slice(0, 2);
      porHora[hora] = (porHora[hora] || 0) + 1;
      const origen = String(f[19] || 'Directo');
      porOrigen[origen] = (porOrigen[origen] || 0) + 1;
      try { JSON.parse(f[16]).forEach(i => { productos[i.nombre] = (productos[i.nombre] || 0) + i.cant; }); } catch (e) {}
    });
  }
  return {
    ok: true, dias,
    hoy: { ventas: hoyVentas, pedidos: hoyPedidos },
    periodo: { ventas, pedidos, domicilios, ticket: pedidos ? Math.round(ventas / pedidos) : 0 },
    porDia, porHora, porOrigen,
    top: Object.keys(productos).map(n => ({ nombre: n, cant: productos[n] })).sort((a, b) => b.cant - a.cant).slice(0, 10)
  };
}

function guardarCocina_(pausa, agotados) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('PAUSA', pausa ? 'si' : 'no');
  const lista = (Array.isArray(agotados) ? agotados : []).map(a => String(a).slice(0, 60)).slice(0, 50);
  props.setProperty('AGOTADOS', JSON.stringify(lista));
  return { ok: true, cocina: estadoPublico_() };
}

/* ============================================================
   Ayudantes
   ============================================================ */
function estadoPublico_() {
  const props = PropertiesService.getScriptProperties();
  let agotados = [];
  try { agotados = JSON.parse(props.getProperty('AGOTADOS') || '[]'); } catch (e) {}
  return { ok: true, pausa: props.getProperty('PAUSA') === 'si', agotados };
}

// permisoDomi: true = el domiciliario puede usar esta acción;
//              lista de estados = solo puede cambiar a esos estados; vacío = solo administrador
function conClave_(datos, fn, permisoDomi) {
  const props = PropertiesService.getScriptProperties();
  const cache = CacheService.getScriptCache();
  const clave = props.getProperty('CLAVE_PANEL'), domi = props.getProperty('CLAVE_DOMI');
  if (!clave) throw new Error('Falta configurar la clave (ejecuta configurarClave).');
  const fallos = Number(cache.get('fallos_clave') || 0);
  if (fallos >= MAX_INTENTOS_CLAVE) return { ok: false, error: 'Demasiados intentos. Espera 15 minutos.' };

  const enviada = typeof datos.clave === 'string' ? datos.clave : '';
  if (enviada && iguales_(enviada, clave)) return fn();
  if (enviada && domi && permisoDomi && iguales_(enviada, domi)) {
    if (Array.isArray(permisoDomi) && permisoDomi.indexOf(datos.estado) === -1) return { ok: false, error: 'Sin permiso' };
    return fn();
  }
  cache.put('fallos_clave', String(fallos + 1), 900);
  Utilities.sleep(800); // frena a quien intente adivinar la clave
  return { ok: false, error: 'Clave incorrecta' };
}

// Comparación de claves en tiempo constante (no revela cuántas letras acertó)
function iguales_(a, b) {
  a = String(a); b = String(b);
  let dif = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) dif |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return dif === 0;
}

// Cuenta eventos en una ventana de tiempo. false = se pasó del límite.
function limiteOk_(llave, maximo, segundos) {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('lim_' + llave) || 0);
  if (n >= maximo) return false;
  cache.put('lim_' + llave, String(n + 1), segundos);
  return true;
}

// Solo acepta "https://maps.google.com/?q=LAT,LON" con números reales
function ubicacionSegura_(v) {
  const m = /^https:\/\/maps\.google\.com\/\?q=(-?\d{1,2}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(String(v || ''));
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon, url: `https://maps.google.com/?q=${lat},${lon}` };
}

function distanciaKm_(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Texto limpio: sin caracteres de control y sin fórmulas de Sheets
function texto_(v, max) {
  const t = String(v == null ? '' : v).replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, max || 300);
  return seguro_(t);
}
// Si un texto empieza con = + - @ Sheets lo ejecutaría como fórmula (p. ej. =IMPORTXML). Lo neutralizamos.
function seguro_(t) {
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}
function entero_(v, min, max) {
  const n = Math.round(Number(v) || 0);
  return Math.min(max, Math.max(min, n));
}
function rango_(v, min, max, defecto) {
  const n = Math.round(Number(v));
  return isFinite(n) && n >= min && n <= max ? n : defecto;
}

function prepararHoja_() {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let hoja = libro.getSheetByName(HOJA_PEDIDOS);
  if (!hoja) {
    hoja = libro.insertSheet(HOJA_PEDIDOS);
    hoja.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS])
      .setFontWeight('bold').setBackground('#130f0c').setFontColor('#f4ead9');
    hoja.setFrozenRows(1);
    hoja.getRange('L:N').setNumberFormat('$#,##0');
    hoja.getRange('B:C').setNumberFormat('@');
    hoja.setColumnWidth(11, 320);
    const regla = SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).build();
    hoja.getRange('D2:D').setDataValidation(regla);
  } else if (hoja.getLastColumn() < COLUMNAS.length) {
    // Hoja creada con la versión anterior: agrega las columnas nuevas (Origen, Alerta)
    hoja.getRange(1, 1, 1, COLUMNAS.length).setValues([COLUMNAS])
      .setFontWeight('bold').setBackground('#130f0c').setFontColor('#f4ead9');
  }
  return hoja;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
