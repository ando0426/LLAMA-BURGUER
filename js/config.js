/* ============================================================
   LLAMA° Burger · DATOS DEL NEGOCIO
   Este es el ÚNICO archivo que necesitas editar para cambiar
   precios, horario, número de WhatsApp, redes, reseñas y textos de la carta.
   ⚠️ Si cambias un precio aquí, cámbialo también en apps-script/Codigo.gs (CATÁLOGO).
   ============================================================ */
"use strict";

/* WhatsApp del negocio: código de país + número, sin + ni espacios */
const WHATSAPP_NUMBER = "573206688840";   // provisional (número de Ander)

/* Redes sociales: pega el enlace completo. Si una red está vacía, su ícono no aparece. */
const REDES = {
  instagram: "",   // ej.: "https://www.instagram.com/llamaburger.co"
  facebook: "",    // ej.: "https://www.facebook.com/llamaburger"
  tiktok: ""       // ej.: "https://www.tiktok.com/@llamaburger"
};

/* Reseñas REALES de clientes (con su permiso). Mientras la lista esté vacía,
   la sección de reseñas no aparece en la página. Formato:
   { nombre: "Laura M.", barrio: "Sabaneta", texto: "La Doble Carne llegó caliente y…", estrellas: 5 } */
const RESENAS = [
];

/* ============================================================
   ⚙️  DATOS DEL NEGOCIO — EDITA AQUÍ (v6)
   Todo lo marcado como EJEMPLO debes cambiarlo por tus datos reales.
   Precios en pesos, sin puntos.
   ============================================================ */
const NEGOCIO = {
  // URL de tu Apps Script (Google Sheets). Mientras diga PEGA-AQUI, la página funciona
  // igual pero los pedidos no se guardan en la hoja. Ver GUIA-PANEL.md
  apiUrl: "https://script.google.com/macros/s/AKfycbxEQTUiFgTCKAPfwaF7F1GSZMG5uQh0VO0-APApi9uuJ1b21ZktYsThrQjRW_iWqa_aOg/exec",
  // Horario (0 = domingo … 6 = sábado). null = cerrado. Formato 24 h.
  horario: {
    0: ["13:00", "21:00"],
    1: null,
    2: ["17:00", "22:00"], 3: ["17:00", "22:00"], 4: ["17:00", "22:00"],
    5: ["17:00", "23:30"], 6: ["17:00", "23:30"]
  },
  pedidoMinimo: 20000,                       // EJEMPLO
  tiempoPreparacion: 20,                     // minutos que tarda la cocina (EJEMPLO)
  // ---------- DOMICILIOS POR KILÓMETRO ----------
  // Cocina: Carrera 48 #87-31, Itagüí.
  // Coordenadas exactas de la cocina (tomadas de Google Maps). Si te mudas, cámbialas:
  //    abre Google Maps, deja el dedo presionado sobre la cocina y copia los dos números que aparecen.
  cocina: { lat: 6.193139568134018, lon: -75.58894185769073 },
  tarifaKm: 2000,          // pesos por kilómetro
  domicilioMinimo: 4000,   // lo mínimo que cobras de domicilio (EJEMPLO)
  coberturaKm: 10,         // hasta cuántos km entregas (EJEMPLO)
  minutosPorKm: 3,         // para estimar la hora de llegada
  pagos: ["Nequi", "Daviplata", "Transferencia Bancolombia", "Efectivo"],  // EJEMPLO
  // Cómo puede pedir cada hamburguesa — EJEMPLO
  combos: [
    { id: "sola", nombre: "Sola", detalle: "Solo la hamburguesa", precio: 0 },
    { id: "combo", nombre: "En combo", detalle: "Con papas a la francesa y gaseosa 400 ml", precio: 7000, destacado: true }
  ],
  adiciones: [                                // EJEMPLO
    { id: "carne", nombre: "Carne extra", precio: 6000 },
    { id: "tocino", nombre: "Tocino extra", precio: 3000 },
    { id: "queso", nombre: "Queso extra", precio: 2000 },
    { id: "salsa", nombre: "Salsa de la casa extra", precio: 1500 }
  ],
  // Productos que se piden aparte — EJEMPLO
  acompanantes: [
    { id: "papas", nombre: "Papas a la francesa", detalle: "Porción mediana", precio: 6000 },
    { id: "papas-tocino", nombre: "Papas con tocino y queso", detalle: "Para compartir", precio: 12000 },
    { id: "gaseosa", nombre: "Gaseosa 400 ml", detalle: "Coca-Cola, Sprite o Quatro", precio: 3500 },
    { id: "limonada", nombre: "Limonada natural", detalle: "Vaso de 16 oz", precio: 5000 },
    { id: "brownie", nombre: "Brownie con arequipe", detalle: "Postre de la casa", precio: 6000 }
  ]
};

/* ============================================================
   DATOS DE LAS HAMBURGUESAS
   Cada capa define: número, nombre, forma visual (clase CSS)
   y lado donde aparece su etiqueta (para alternar izquierda/derecha).
   ============================================================ */
const BURGERS = {
  especial: {
    name: "Especial de la Casa",
    price: "20.000",
    tagline: "Cerdo desmechado bañado en BBQ, sobre carne a la parrilla y papas crispy.",
    layers: [
      { n: 1, name: "Pan superior (brioche)", shape: "bun-top", side: "right" },
      { n: 2, name: "Pepinillos", shape: "pickles", side: "left" },
      { n: 3, name: "Carne desmechada (cerdo)", shape: "pulled-pork", side: "right" },
      { n: 4, name: "Salsa BBQ", shape: "sauce-bbq", side: "left" },
      { n: 5, name: "Queso", shape: "cheese", side: "right" },
      { n: 6, name: "Carne de hamburguesa", shape: "patty", side: "left" },
      { n: 7, name: "Papas crispy (crocantes)", shape: "fries", side: "right" },
      { n: 8, name: "Salsa rosada", shape: "sauce-pink", side: "left" },
      { n: 9, name: "Pan inferior (brioche)", shape: "bun-bottom", side: "right" }
    ]
  },
  doble: {
    name: "Doble Carne",
    price: "20.000",
    tagline: "Dos carnes, pollo empanado, aros BBQ y tocino, entre pan artesanal.",
    layers: [
      { n: 1, name: "Pan artesanal brioche", shape: "bun-top", side: "right" },
      { n: 2, name: "Tiras de pollo empanado", shape: "chicken", side: "left" },
      { n: 3, name: "Aros de cebolla apanados BBQ", shape: "onion-rings", side: "right" },
      { n: 4, name: "Salsa BBQ", shape: "sauce-bbq", side: "left" },
      { n: 5, name: "Queso mozzarella", shape: "cheese-mozz", side: "right" },
      { n: 6, name: "Tocino", shape: "bacon", side: "left" },
      { n: 7, name: "Carne mixta", shape: "patty", side: "right" },
      { n: 8, name: "Segunda carne (carne de res)", shape: "patty2", side: "left" },
      { n: 9, name: "Ripio de papa", shape: "fries", side: "right" },
      { n: 10, name: "Salsa rosada y mayonesa ahumada", shape: "sauce-pink", side: "left" },
      { n: 11, name: "Pan inferior brioche", shape: "bun-bottom", side: "right" }
    ]
  }
};

/* Textos de la carta animada */
const CARTA = {
  especial: {
    desc: "Pan brioche, pepinillos, cerdo desmechado en BBQ, queso, carne a la parrilla, papas crispy y salsa rosada.",
    puntos: ["Carne desmechada de cerdo en BBQ", "Carne de hamburguesa a la parrilla", "Papas crispy y salsa rosada"]
  },
  doble: {
    desc: "Pan artesanal, pollo empanado, aros de cebolla BBQ, mozzarella, tocino, doble carne, ripio de papa y salsa rosada ahumada.",
    puntos: ["Tiras de pollo empanado + aros BBQ", "Carne mixta + segunda carne de res", "Tocino, mozzarella y ripio de papa"]
  }
};
