/**
 * ============================================================
 *  LLAMA° Burger — Conexión con Google Sheets (Apps Script)
 * ============================================================
 *  Este código vive dentro de tu Google Sheets
 *  (Extensiones → Apps Script). Hace tres cosas:
 *   1. Recibe los pedidos de la página web y los guarda en la hoja "Pedidos".
 *   2. Le entrega al panel administrativo la lista de pedidos (solo con la clave).
 *   3. Guarda el estado de la cocina: pausada o no, y los productos agotados.
 *
 *  La CLAVE del panel NO va en este código. Se configura una sola vez
 *  ejecutando la función configurarClave() (ver la guía).
 * ============================================================
 */

const HOJA_PEDIDOS = 'Pedidos';
const ESTADOS = ['Nuevo', 'En preparación', 'En camino', 'Entregado', 'Cancelado'];
const COLUMNAS = [
  'ID', 'Fecha', 'Hora', 'Estado', 'Cliente', 'Barrio', 'Dirección', 'Indicaciones',
  'Ubicación', 'Km', 'Productos', 'Subtotal', 'Domicilio', 'Total', 'Pago', 'Entrega',
  'Items (JSON)', 'Actualizado', 'Celular'
];
const ZONA = 'America/Bogota';

/* ---------- Ejecuta esta función UNA vez para crear tu clave ---------- */
function configurarClave() {
  const clave = 'CAMBIA-ESTA-CLAVE';   // ← escribe aquí tu clave y ejecuta la función
  if (/^CAMBIA/.test(clave) || clave.length < 6) {   // (no cambies esta línea)
    throw new Error('Escribe una clave de al menos 6 caracteres en la línea de arriba.');
  }
  PropertiesService.getScriptProperties().setProperty('CLAVE_PANEL', clave);
  prepararHoja_();
  Logger.log('Listo: clave guardada y hoja "Pedidos" preparada. Ya puedes borrar la clave de la línea de arriba.');
}

/* ---------- Clave del DOMICILIARIO (solo ve y entrega pedidos) ---------- */
function configurarClaveDomiciliario() {
  const clave = 'CAMBIA-CLAVE-DOMI';   // ← escribe aquí la clave del domiciliario y ejecuta la función
  if (/^CAMBIA/.test(clave) || clave.length < 6) {   // (no cambies esta línea)
    throw new Error('Escribe una clave de al menos 6 caracteres en la línea de arriba.');
  }
  PropertiesService.getScriptProperties().setProperty('CLAVE_DOMI', clave);
  Logger.log('Listo: clave del domiciliario guardada. Ya puedes borrarla de la línea de arriba.');
}

/* ============================================================
   Entradas de la web app
   ============================================================ */
function doGet(e) {
  const accion = (e.parameter && e.parameter.accion) || 'publico';
  if (accion === 'publico') return json_(estadoPublico_());
  return json_({ ok: false, error: 'Acción no válida' });
}

function doPost(e) {
  let datos;
  try { datos = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Datos inválidos' }); }

  try {
    switch (datos.accion) {
      case 'nuevoPedido':   return json_(nuevoPedido_(datos.pedido));
      case 'login':         return json_(conClave_(datos, () => ({ ok: true }), datos.rol === 'domi'));
      case 'listar':        return json_(conClave_(datos, () => listar_(datos.dias || 2)));
      case 'cambiarEstado': return json_(conClave_(datos, () => cambiarEstado_(datos.id, datos.estado), ['En camino', 'Entregado']));
      case 'listarRuta':    return json_(conClave_(datos, () => listarRuta_(), true));
      case 'resumen':       return json_(conClave_(datos, () => resumen_(datos.dias || 30)));
      case 'guardarCocina': return json_(conClave_(datos, () => guardarCocina_(datos.pausa, datos.agotados)));
      default:              return json_({ ok: false, error: 'Acción no válida' });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/* ============================================================
   Acciones
   ============================================================ */
function nuevoPedido_(p) {
  if (!p || typeof p !== 'object') throw new Error('Pedido vacío');
  const texto = v => String(v == null ? '' : v).slice(0, 300);
  const num = v => Math.max(0, Math.round(Number(v) || 0));
  if (!p.id || !/^LL-[A-Z0-9-]{4,20}$/.test(p.id)) throw new Error('ID inválido');
  if (!Array.isArray(p.items) || !p.items.length || p.items.length > 40) throw new Error('Pedido sin productos');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hoja = prepararHoja_();
    // Evita guardar el mismo pedido dos veces (si el cliente toca el botón de nuevo)
    const ids = hoja.getRange(2, 1, Math.max(1, hoja.getLastRow() - 1), 1).getValues().flat();
    if (ids.indexOf(p.id) !== -1) return { ok: true, id: p.id, repetido: true };

    const ahora = new Date();
    const items = p.items.map(i => ({ nombre: texto(i.nombre), cant: num(i.cant), unit: num(i.unit), detalle: texto((i.detalle || []).join(' · ')), nota: texto(i.nota) }));
    const productos = items.map(i => `${i.cant}x ${i.nombre}${i.detalle ? ' (' + i.detalle + ')' : ''}${i.nota ? ' — Nota: ' + i.nota : ''}`).join('\n');
    hoja.appendRow([
      p.id,
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd'),
      Utilities.formatDate(ahora, ZONA, 'HH:mm'),
      'Nuevo',
      texto(p.cliente), texto(p.barrio), texto(p.direccion), texto(p.indicaciones),
      texto(p.ubicacion), Number(p.km) || 0,
      productos, num(p.subtotal), num(p.domicilio), num(p.total),
      texto(p.pago), texto(p.entrega),
      JSON.stringify(items).slice(0, 45000),
      Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd HH:mm'),
      "'" + texto(p.celular).replace(/[^0-9+ ]/g, '').slice(0, 15)
    ]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, id: p.id };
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
      total: Number(String(f[13]).replace(/\D/g, '')), pago: f[14], entrega: f[15], celular: f[18]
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
  const porDia = {}, productos = {}, porHora = {};
  let hoyVentas = 0, hoyPedidos = 0, ventas = 0, pedidos = 0, domicilios = 0;
  if (filas > 0) {
    hoja.getRange(2, 1, filas, COLUMNAS.length).getValues().forEach(f => {
      const fecha = f[1] instanceof Date ? Utilities.formatDate(f[1], ZONA, 'yyyy-MM-dd') : String(f[1]);
      if (!f[0] || fecha < desde || f[3] === 'Cancelado') return;
      const total = Number(f[13]) || 0, sub = Number(f[11]) || 0;
      ventas += sub; pedidos++; domicilios += Number(f[12]) || 0;
      if (fecha === hoy) { hoyVentas += sub; hoyPedidos++; }
      porDia[fecha] = (porDia[fecha] || 0) + sub;
      const hora = String(f[2] instanceof Date ? Utilities.formatDate(f[2], ZONA, 'HH') : f[2]).slice(0, 2);
      porHora[hora] = (porHora[hora] || 0) + 1;
      try { JSON.parse(f[16]).forEach(i => { productos[i.nombre] = (productos[i.nombre] || 0) + i.cant; }); } catch (e) {}
    });
  }
  return {
    ok: true, dias,
    hoy: { ventas: hoyVentas, pedidos: hoyPedidos },
    periodo: { ventas, pedidos, domicilios, ticket: pedidos ? Math.round(ventas / pedidos) : 0 },
    porDia, porHora,
    top: Object.keys(productos).map(n => ({ nombre: n, cant: productos[n] })).sort((a, b) => b.cant - a.cant).slice(0, 10)
  };
}

function guardarCocina_(pausa, agotados) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('PAUSA', pausa ? 'si' : 'no');
  props.setProperty('AGOTADOS', JSON.stringify((agotados || []).map(String).slice(0, 50)));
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
  const clave = props.getProperty('CLAVE_PANEL'), domi = props.getProperty('CLAVE_DOMI');
  if (!clave) throw new Error('Falta configurar la clave (ejecuta configurarClave).');
  if (datos.clave && datos.clave === clave) return fn();
  if (datos.clave && domi && datos.clave === domi && permisoDomi) {
    if (Array.isArray(permisoDomi) && permisoDomi.indexOf(datos.estado) === -1) return { ok: false, error: 'Sin permiso' };
    return fn();
  }
  Utilities.sleep(800); // frena a quien intente adivinar la clave
  return { ok: false, error: 'Clave incorrecta' };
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
  }
  return hoja;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
