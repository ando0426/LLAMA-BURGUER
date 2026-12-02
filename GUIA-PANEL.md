# Guía: conectar LLAMA° Burger con Google Sheets

> ## 🔒 Actualización v9 (diciembre 2026): hazla UNA vez
> La página nueva manda más datos (origen del pedido y referencias de precio). Para que el Apps Script los use:
> 1. Abre tu hoja → **Extensiones → Apps Script**.
> 2. Borra todo el código y pega el contenido completo de `apps-script/Codigo.gs`. Guarda con Ctrl + S.
> 3. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.** La URL no cambia.
> 4. Tus claves siguen funcionando. La hoja agrega sola dos columnas nuevas: **Origen** y **Alerta**.
>
> **Qué hace ahora el servidor:**
> - Revisa cada pedido contra el **CATÁLOGO** del Apps Script. Si alguien cambia un precio desde el navegador, el pedido llega al panel con un recuadro rojo **"⚠ Revisa antes de preparar"**.
> - Bloquea textos que Google Sheets ejecutaría como fórmula (los que empiezan con `=`).
> - Solo acepta ubicaciones reales de Google Maps (bloquea enlaces peligrosos en el botón 📍).
> - Frena pedidos basura: máximo 3 pedidos del mismo celular cada 15 minutos y 40 en total cada 10 minutos.
> - Después de 20 claves equivocadas, bloquea el acceso al panel durante 15 minutos.
>
> **⚠️ Regla de oro:** si cambias un precio en `js/config.js`, cámbialo también en el `CATALOGO` de `Codigo.gs` y vuelve a implementar. Si no coinciden, todos los pedidos llegarán con alerta.


Tiempo: unos 10 minutos. Solo se hace una vez.

## Qué vas a tener al terminar

- Cada pedido de la página queda guardado en una hoja de Google Sheets.
- Un panel en `https://ando0426.github.io/LLAMA-BURGUER/admin.html`, protegido con tu clave, donde:
  - ves los pedidos en vivo, con sonido cuando llega uno nuevo;
  - los mueves entre **Nuevo → En preparación → En camino → Entregado**;
  - le escribes al cliente por WhatsApp con un mensaje ya listo;
  - copias los datos para el domiciliario;
  - ves las ventas del día, del mes y lo más vendido;
  - pausas la cocina o marcas productos agotados, y la página web cambia sola.

---

## Paso 1. Crear la hoja

1. Entra a <https://sheets.new> con la cuenta de Google del negocio.
2. Arriba a la izquierda, cámbiale el nombre a **LLAMA Burger · Pedidos**.

## Paso 2. Pegar el código

1. En la hoja, ve al menú **Extensiones → Apps Script**.
2. Borra todo lo que aparece en el editor.
3. Abre el archivo `apps-script/Codigo.gs` de tu carpeta, copia todo su contenido y pégalo en el editor.
4. Guarda con el ícono del disquete (o con Ctrl + S).

## Paso 3. Crear tu clave del panel

1. En el código, busca la línea:
   `const clave = 'CAMBIA-ESTA-CLAVE';`
   y escribe tu clave entre las comillas, por ejemplo `'Llama#Itagui2026'`. Usa mínimo 10 caracteres, con letras, números y un símbolo, y no la compartas.
2. Guarda.
3. Arriba, en la lista de funciones, elige **configurarClave** y toca **Ejecutar**.
4. Google te pedirá permisos:
   - Toca **Revisar permisos** y elige tu cuenta.
   - Si sale **"Google no verificó esta app"**, toca **Configuración avanzada** y luego **Ir a … (no seguro)**. Sale porque el script lo creaste tú y no Google; es normal.
   - Toca **Permitir**.
5. Abajo debe aparecer: *"Listo: clave guardada y hoja 'Pedidos' preparada"*.
6. **Borra tu clave del código**: vuelve a dejar `'CAMBIA-ESTA-CLAVE'` y guarda. La clave ya quedó guardada en un lugar privado del script.

## Paso 4. Publicar el script

1. Arriba a la derecha toca **Implementar → Nueva implementación**.
2. En el engranaje ⚙️ elige **Aplicación web**.
3. Configura:
   - **Ejecutar como:** Yo (tu correo)
   - **Quién tiene acceso:** Cualquier persona
4. Toca **Implementar** y copia la **URL de la aplicación web**. Termina en `/exec`.

> "Cualquier persona" es necesario para que la página web pueda guardar los pedidos. Aun así, nadie puede **ver** los pedidos sin tu clave.

## Paso 5. Pegar la URL en la página y en el panel

Pega la misma URL en dos archivos:

- **js/config.js**: busca `apiUrl:` y reemplaza el texto entre comillas por tu URL.
- **admin.html**: busca `const API_URL = "PEGA-AQUI-LA-URL-DE-APPS-SCRIPT";` y haz lo mismo.

Sube los dos archivos a GitHub. También puedes pasarle la URL a Claude para que lo haga.

## Paso 6. Probar

1. Abre tu página y haz un pedido de prueba.
2. Abre `https://ando0426.github.io/LLAMA-BURGUER/admin.html`, escribe tu clave y verifica que aparezca el pedido.
3. En la hoja **Pedidos** de Google Sheets también debe aparecer la fila.
4. Cancela el pedido de prueba desde el panel con la ✕.

---

## Paso 7. Panel del domiciliario (rutas)

Panel: `https://ando0426.github.io/LLAMA-BURGUER/domiciliario.html`. Está hecho para abrirlo en el celular del domiciliario.

**Activarlo (una sola vez):**
1. En Apps Script, borra todo el código y pega el `apps-script/Codigo.gs` actualizado. Guarda.
2. En la línea `const clave = 'CAMBIA-CLAVE-DOMI';` de la función **configurarClaveDomiciliario**, escribe la clave del domiciliario. Debe ser distinta a la tuya.
3. Elige **configurarClaveDomiciliario** y toca **Ejecutar**.
4. Borra esa clave del código y guarda.
5. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.** La URL no cambia.

**Qué ve el domiciliario:** solo los pedidos en preparación y en camino, con dirección, celular y cuánto cobrar. No ve las ventas ni el resto del panel, y solo puede marcar pedidos como "En camino" o "Entregado".

**Cómo arma las rutas:**
- Toma los pedidos **En preparación**, empieza por el más lejano y le suma los pedidos cercanos que menos alargan el viaje.
- El máximo de pedidos por viaje y la distancia para agrupar se ajustan arriba de la lista. Por defecto son 4 pedidos y 2 km.
- Ordena las paradas para recorrer la menor distancia desde la cocina.
- **Abrir en Maps** abre la ruta completa con todas las paradas en Google Maps.
- **Salir con esta ruta** pasa todos esos pedidos a "En camino" y abre la navegación.

**Consejo:** en la cocina, pasa los pedidos a "En preparación" apenas empiecen a cocinarse. Así el domiciliario ve con tiempo qué puede llevar junto.

---

## Preguntas frecuentes

**Cambié el código del Apps Script y no se nota.**
Ve a **Implementar → Gestionar implementaciones**, toca el lápiz ✏️, elige **Versión: Nueva versión** y toca **Implementar**. La URL no cambia.

**Olvidé la clave.**
Repite el Paso 3 con una clave nueva. No necesitas volver a publicar.

**¿El panel funciona en el celular?**
Sí. Ábrelo en Chrome y, desde el menú ⋮, elige **Agregar a la pantalla principal** para tenerlo como app. Para que suene cuando llegue un pedido, deja la pestaña del panel abierta y toca **🔔 Sonido** una vez.

**¿Puedo editar los pedidos directamente en la hoja?**
Sí. La columna **Estado** tiene una lista desplegable. El panel toma los cambios en la siguiente actualización (cada 15 segundos).

**Productos agotados.**
Los nombres de la lista `PRODUCTOS` en `admin.html` deben escribirse igual que en la página web. Si agregas un producto nuevo a la carta, agrégalo también a esa lista.

**Datos de los clientes.**
La hoja guarda nombre, celular y dirección. Compártela solo con quien la necesite. La página ya muestra un aviso de que esos datos se usan solo para el pedido. En Colombia, el tratamiento de datos personales está regulado por la Ley 1581 de 2012 (habeas data).


**¿Cómo sé de qué red llegan los pedidos?**
Usa estos enlaces en tus redes. El pedido llega marcado y en **Ventas → ¿De dónde llegan los pedidos?** ves cuántos trae cada red:
- Bio de Instagram: `https://ando0426.github.io/LLAMA-BURGUER/?origen=instagram`
- Facebook: `https://ando0426.github.io/LLAMA-BURGUER/?origen=facebook`
- TikTok: `https://ando0426.github.io/LLAMA-BURGUER/?origen=tiktok`
- Volantes o stickers con QR: `https://ando0426.github.io/LLAMA-BURGUER/?origen=qr`

**¿Dónde cambio precios, horario, redes o reseñas?**
Todo está en `js/config.js`. Las reseñas solo aparecen en la página cuando agregas al menos una a la lista `RESENAS` (usa reseñas reales y pide permiso al cliente para publicar su nombre).
