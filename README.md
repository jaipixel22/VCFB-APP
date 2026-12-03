# Victory Box Local

App de gestión para un box de entrenamiento, hecha con Expo SDK 58 y almacenamiento local (SQLite). No necesita backend.

## Descargar el APK

Cada cambio en `main` compila un APK automáticamente con GitHub Actions. La descarga está en la sección **Releases**:

```text
https://github.com/jaipixel22/VCFB-APP/releases/tag/apk-latest
```

El APK está firmado con la clave de depuración de Android: sirve para instalar y probar en un teléfono, no para publicar en Play Store.

## Desarrollo

```bash
yarn install
yarn start
```

Abre el proyecto con Expo Go en el teléfono. La app funciona sin conexión después de la primera carga.

Pruebas:

```bash
yarn test
```

## PIN local

- El PIN se guarda como una huella SHA-256 con sal, nunca en texto plano.
- Se almacena en SecureStore y además en SQLite. Si SecureStore falla en un dispositivo, SQLite mantiene el PIN y el bloqueo sigue funcionando.
- La entrada usa un teclado numérico tipo pantalla de bloqueo. Si se conoce la longitud del PIN, se desbloquea automáticamente al completar los dígitos.
- «¿Olvidaste tu PIN?» permite restablecer el acceso. Si los datos estaban cifrados, no se pueden recuperar sin la clave; si no estaban cifrados, se conservan.

## Generar un APK

### Opción recomendada: EAS Build (en la nube)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

El perfil `preview` de `eas.json` genera un **APK instalable**. Al terminar, EAS muestra un enlace de descarga. La primera vez pedirá crear el proyecto en tu cuenta de Expo.

Para generar un AAB de Play Store:

```bash
eas build -p android --profile production
```

### Opción local (requiere JDK 17 y Android SDK)

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleDebug
```

El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

Para una versión release firmada, configura un keystore y ejecuta `./gradlew assembleRelease`; con EAS el keystore se gestiona automáticamente.

## Logo

`assets/icon.png` es la V negra sobre fondo rojo `#D7262E`. `assets/adaptive-icon.png` contiene la V con fondo transparente y `app.json` aplica el rojo como color de fondo adaptativo.

## Plataforma TV (pizarra digital)

Este repositorio ahora incluye dos subproyectos independientes para reemplazar la pizarra física del box:

```text
backend/   FastAPI + WebSocket + SQLite (WOD activo por sala)
tv/        App Expo dedicada a Android TV (APK independiente)
```

El móvil agrega un botón **«📺 Enviar WOD de hoy a TV»** en la pantalla de WODs. La configuración de IP y código de sala de 4 dígitos se guarda en SecureStore.

### Arrancar el backend

```powershell
cd backend
.\run.ps1
```

El servidor queda en `http://IP_DEL_BOX:8000`. Más detalles en `backend/README.md`.

### Compilar la app de Android TV

```powershell
cd tv
npm install
npx expo prebuild --platform android
```

Para generar el APK:

```powershell
cd tv
npm install -g eas-cli
eas build -p android --profile preview
```

O con el workflow de GitHub Actions: cada cambio en `tv/**` publica el APK en el release `apk-tv-latest`.

### Flujo de uso

1. La TV abre `VCFB-TV` y muestra el código de sala de 4 dígitos.
2. En el móvil: WODs → ⚙ → IP del servidor + código de sala.
3. Pulsar **«📺 Enviar WOD de hoy a TV»**.
4. El backend guarda el WOD y lo emite por WebSocket a todas las TVs de esa sala.

