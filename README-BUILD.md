# Compilación de Ice Run 1.1.2

## Requisitos

- Node.js 20 o posterior
- JDK 17
- Android SDK Platform 34
- Android SDK Build Tools
- Variable `ANDROID_HOME` o `ANDROID_SDK_ROOT`

## APK con Capacitor

```powershell
npm install
npm run build:www
npx cap add android
npx cap sync android
npm run android:assets
npm run build:apk
```

Configurar las plantillas de `android-config/` dentro del proyecto Android generado:

- `AndroidManifest.xml`: orientación horizontal y aceleración de hardware.
- `app-build.gradle`: `minSdk 24`, `targetSdk 34`, versión `1.1.2`.

El APK release queda en `android/app/build/outputs/apk/release/`.

## Firma
npx cap open android
```

O generar directamente desde CLI:

```powershell
npm run build:apk
```

El resultado release se genera en `android/app/build/outputs/apk/release/`.

La configuración base está en `capacitor.config.json`. Android debe usar:

- `minSdk 24`
- `targetSdk 34`
- orientación `sensorLandscape`
- aceleración de hardware habilitada
- permisos mínimos

Plantillas en `android-config/AndroidManifest.xml` y `android-config/app-build.gradle`.

## Firma release

Crear una clave:

```powershell
keytool -genkeypair -v -keystore ice-run-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ice-run
```

No guardar contraseñas ni el archivo `.jks` dentro del repositorio.

## PWA

`manifest.webmanifest` permite instalación ligera. Servir por HTTPS y usar `Add to Home Screen`.
En `android/gradle.properties` o variables de entorno:

```properties
ICE_RUN_STORE_FILE=C:/ruta/ice-run-release.jks
ICE_RUN_STORE_PASSWORD=contraseña
ICE_RUN_KEY_ALIAS=ice-run
ICE_RUN_KEY_PASSWORD=contraseña
```

Configurar `signingConfigs.release` en `android/app/build.gradle` y no subir contraseñas ni archivos `.jks` al repositorio.

## PWA alternativa

El proyecto incluye `manifest.webmanifest` y `sw.js`. Servir el proyecto por HTTPS:

```powershell
npx serve .
```

Después abrir `/html/index.html` o abrir `index.html` desde la raíz. La PWA permite añadir el juego a inicio sin empaquetado nativo.

## Escritura y Android

El guardado principal sigue usando `localStorage` con clave `iceRun_v14`. Es válido dentro de WebView de Capacitor; si una versión futura restringe el acceso, migrar `Save.write/load` a `@capacitor/preferences` y mantener un fallback a IndexedDB o `localStorage`.

El módulo `video-audio.js`:

- pausa el juego al perder foco o visibilidad;
- pausa/reanuda música con el estado de la aplicación;
- detecta orientación y muestra una sugerencia portrait;
- escucha el botón atrás de Android si el plugin `App` de Capacitor está disponible.
