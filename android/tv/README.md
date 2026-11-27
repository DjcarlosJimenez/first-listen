# First Listen para Android TV

Este proyecto usa el mismo identificador de publicación que la app móvil,
`net.firstlisten.app`, con un paquete independiente para la pista de Android TV.
El APK de prueba usa `net.firstlisten.app.tv.preview`.

La app de TV abre el catálogo dentro de un WebView. El APK de prueba apunta a
`http://10.0.2.2:3027/DJCarlosJimenez/tv?tvApp=1`, la dirección del servidor
de la PC desde el emulador. La vista local se sirve desde
`work/deploy-floating-player-20261114` en el puerto 3027.

Con el SDK y Java 17 configurados, en la raíz del repositorio:

```powershell
./android/twa/gradlew.bat -p android/tv assembleDebug bundleRelease
```

Para probar en un televisor Android TV, Google TV o Fire OS en la misma red,
usa la IP privada y el puerto del servidor de prueba:

```powershell
./android/twa/gradlew.bat -p android/tv assembleDebug -PtvPreviewHost=10.0.0.15 -PtvPreviewPort=3037
adb install -r android/tv/build/outputs/apk/debug/FirstListenTV-debug.apk
```

La IP queda en el APK de prueba. La app se abre desde el menú del televisor como
**DJ Carlos TV · Prueba**. Para volver al emulador, compila sin las dos opciones
`tvPreview`. Amazon Fire OS admite el mismo contenedor Android para evaluación.
Usa `assembleRelease` para generar el APK sin firmar que servirá para preparar
una futura entrega a Amazon. [Compatibilidad con Fire OS](https://developer.amazon.com/docs/fire-tv/differences-from-android-tv-development).

Los resultados se encuentran en `build/outputs` dentro de este directorio.
El AAB de lanzamiento queda sin firmar mientras se valida la app.

Antes de publicar, verifica la reproducción real con el mando en Android TV,
incluidos los anuncios del reproductor integrado. Captura la pantalla de TV
para Play Console después de esa prueba. El AAB de lanzamiento requiere que la
ruta HTTPS de TV esté disponible y que se haya completado la revisión de
contenido de YouTube y las declaraciones de Google Play.
