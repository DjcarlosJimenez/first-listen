# DJ Carlos Jiménez en Smart TV

El catálogo oficial para el mando está en [djcarlosjimenez.com.mx/tv](https://djcarlosjimenez.com.mx/tv). El paquete IPK de distribución abre esa ruta. El paquete de prueba abre `/DJCarlosJimenez/tv` en el servidor de la red local.

## Prueba en Android TV, Google TV y Fire OS

Usa el APK de [Android TV](../android/tv/README.md). Prueba el inicio desde el
icono, la navegación con flechas y OK, Atrás, la reproducción de una canción y
un video, los anuncios del reproductor cuando se muestren y la pausa al pulsar
Inicio en el mando. Para Fire OS, comprueba también el WebView del modelo
y la instalación con ADB. [Pruebas en Fire TV](https://developer.amazon.com/docs/fire-tv/installing-and-running-your-app)

## Acceso desde el navegador LG

Abre la ruta oficial y elige **Guardar en Favoritos** para ver los pasos. En el navegador de LG abre el menú **Más** y elige **Añadir a Favoritos**. Cuando el navegador proporciona una solicitud de instalación PWA, el sitio muestra **Instalar DJ Carlos** y abre esa solicitud. [Navegador de LG](https://www.lg.com/sg/support/product-support/troubleshoot/help-library/cs-CT52001362-20153257222228/)

Durante la temporada se intenta iniciar el saludo al abrir la vista oficial de TV. Si YouTube bloquea el arranque o tarda en responder, la página conserva el saludo y ofrece **Reproducir saludo** para continuar con el mando. **Omitir saludo** lleva a la selección actual. Con **Continua** activada, al terminar una pista se carga la siguiente en el mismo reproductor. [Eventos del reproductor de YouTube](https://developers.google.com/youtube/iframe_api_reference?hl=es-419)

## Compilación y prueba en LG webOS

```powershell
npm install --prefix outputs/tv-tools --no-save --no-package-lock --ignore-scripts @webos-tools/cli@3.2.6
node scripts/build-webos-tv.mjs --preview http://10.0.0.15:3037
node scripts/build-webos-tv.mjs
```

Los IPK se guardan en `outputs/tv-packages/webos`. Instala el archivo
`.preview_<versión>_all.ipk` con `ares-install` en un TV conectado mediante
**Developer Mode**. Comprueba tanto la navegación dentro del catálogo como el
regreso desde los documentos legales y la salida con Atrás. Verifica la
reproducción en cada generación de webOS que se vaya a admitir. La distribución
requiere enviar el IPK HTTPS a LG Seller Lounge después de probarlo.
[Prueba en un LG real](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app)
[Revisión de LG](https://webostv.developer.lge.com/distribute/app-approval-process)

## Otras plataformas

- **Samsung Tizen.** Samsung restringe las aplicaciones alojadas. Para una
  app de Smart Hub, se debe empaquetar la interfaz y validar el método de
  reproducción con Samsung. Si se quiere usar el catálogo alojado, se necesita
  una excepción de Samsung. En el navegador compatible queda la prueba como
  favorito. [Política de apps alojadas de Samsung](https://developer.samsung.com/smarttv/develop/faq/hosted-applications.html)
- **Roku TV.** El catálogo actual usa el reproductor incrustado de YouTube. Una
  app de Roku requiere SceneGraph y archivos o transmisiones compatibles
  que se tengan derechos de distribuir. [Reproducción en Roku](https://developer.roku.com/dev/docs/playing-videos)
- **Amazon Vega OS.** Algunos Fire TV usan Vega OS y requieren una versión
  propia. [Dispositivos y pruebas de Vega OS](https://developer.amazon.com/docs/vega/latest/run-apps)
