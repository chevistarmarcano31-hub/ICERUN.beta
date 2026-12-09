# Compilación de Ice Run 1.1.2

## Requisitos

- Node.js 20 o posterior
- JDK 17
- Android SDK Platform 34
- Android SDK Build Tools
- Variables `ANDROID_HOME` o `ANDROID_SDK_ROOT`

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

```powershell
keytool -genkeypair -v -keystore ice-run-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias ice-run
```

No guardar contraseñas ni el archivo `.jks` dentro del repositorio.

## PWA

`manifest.webmanifest` permite instalación ligera. Servir por HTTPS y usar `Add to Home Screen`.
