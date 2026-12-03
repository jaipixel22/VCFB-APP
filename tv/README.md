# VCFB TV — Pizarra digital para Android TV

App **independiente** de Expo SDK 58 para el Android TV del gimnasio. Recibe el WOD
activo desde la app móvil por el backend FastAPI y lo muestra a pantalla completa,
sin scroll, con tipografía adaptativa para leerlo a 10–15 metros.

## Características

- **Landscape 16:9** forzado y pantalla inmersiva (sin barras).
- **Wakelock** con `expo-keep-awake`: la TV no entra en reposo durante la clase.
- **Cero scroll**: 1–3 columnas y tamaño de fuente calculado para que todo quepa.
- **Tiempo real** por WebSocket, con reconexión automática cada 3 s.
- Si se cae el Wi-Fi, **conserva el último WOD** en pantalla.
- **Configuración sin recompilar**: URL/IP del backend y código de sala de 4 dígitos
  guardados en SecureStore, accesibles con el engranaje ⚙ de la esquina.
- Identidad Victory CrossFit Box: `#0A0A0A`, `#171717`, `#E11D48`, texto blanco.
- **Android TV nativo**: Leanback launcher, banner TV y `usesCleartextTraffic` para
  HTTP/WS en la red local.

## Requisitos

- Node.js 20+
- npm 10+ (este proyecto usa **solo npm**, no yarn)
- Para compilar APK: JDK 17 + Android SDK, o EAS Build en la nube
- Backend `backend/` corriendo en la LAN del box

## Instalar y ejecutar

```bash
cd tv
npm install
npm start
```

Para abrir directamente en un emulador/dispositivo Android:

```bash
npm run android
```

> Este proyecto es independiente del móvil. No lo ejecutes desde la raíz de
> `VCFB-APP`, porque la app móvil bloquea `tv/` en su Metro config.

## Configurar la TV (sin recompilar)

1. En la TV, abre la app. La primera vez verás el menú de configuración.
2. Escribe la IP del servidor FastAPI, por ejemplo `http://192.168.1.50:8000`.
3. Escribe el código de sala de 4 dígitos que quieras usar (ej. `4821`).
4. Pulsa **Guardar y conectar**.
5. Para volver a abrirlo con el control remoto, navega hasta el engranaje ⚙ de la
   esquina inferior derecha.

El código de sala debe coincidir con el que configures en la app móvil.

## Compilar el APK

### Opción recomendada: EAS Build

```bash
cd tv
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

El perfil `preview` genera un **APK instalable**. Al terminar, EAS muestra el enlace
de descarga.

### Opción local

```bash
cd tv
npm install
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
```

En Windows:

```powershell
cd tv
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease
```

El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.

### Instalar en el Android TV

Activa **Depuración ADB** en la TV y conéctate por la red:

```bash
adb connect 192.168.1.80:5555
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

## Backend

El backend vive en `../backend/`. Arranque rápido en Windows:

```powershell
cd ../backend
.\run.ps1
```

Debe quedar accesible desde la TV y el teléfono en `http://IP_DEL_BOX:8000`.
Abre el puerto 8000 en el firewall de la PC.

## Cómo funciona

```text
VCFB-APP (móvil)
   │  POST /api/tv/wod  (título, fecha, bloques, sala)
   ▼
backend FastAPI ── SQLite (WOD activo por sala)
   │  WS /ws/tv?room=4821
   ▼
VCFB-TV (Android TV)
```

- Al abrir, la TV hace `GET /api/tv/wod?room=4821` y luego se suscribe al WebSocket.
- Cuando el móvil publica, el backend guarda y emite al instante a las TVs de esa sala.
- La TV reconecta cada 3 s sin tapar el entrenamiento con pantallas de error.

## Estructura

```text
tv/
├─ App.js                         arranque, keep-awake, inmersivo, WS
├─ app.json                       orientación, cleartext, plugins
├─ eas.json                       perfil APK
├─ plugins/withAndroidTv.js       Leanback, banner, landscape, cleartext
├─ src/
│  ├─ api.js                      GET + WebSocket con reintento
│  ├─ config.js                   SecureStore (IP + sala)
│  ├─ format.js                   fechas en español
│  ├─ layout.js                   columnas + fuente adaptativa
│  ├─ theme.js                    paleta Victory Box
│  └─ components/
│     ├─ WodBoard.js              pizarra sin scroll
│     └─ SettingsOverlay.js       menú D-Pad
├─ assets/
│  ├─ icon.png
│  ├─ adaptive-icon.png
│  ├─ splash.png
│  └─ tv-banner.png               320×180 para el launcher de Android TV
└─ tests/layout.test.js
```

## Solución de problemas

| Problema | Solución |
|---|---|
| La TV no conecta | Verifica que TV y PC estén en la misma red y usa la IP LAN, no `localhost`. |
| HTTP bloqueado | La app fuerza `usesCleartextTraffic=true`; si usas un APK viejo, recompílalo. |
| No aparece en el launcher TV | Asegúrate de instalar el APK generado con el plugin `withAndroidTv`. |
| El WOD no cambia | Confirma que móvil y TV usan el **mismo código de 4 dígitos**. |
| El puerto no responde | Permite `8000` en el firewall de Windows y arranca uvicorn con `--host 0.0.0.0`. |
| Texto cortado | Aumenta el espacio reduciendo bloques o usa 2 columnas; el layout ya ajusta la fuente. |

## Tests

```bash
cd tv
npm test
```

## Seguridad

Este APK está pensado para la red privada del box. No expongas el backend a Internet
sin HTTPS y autenticación. El código de sala separa pantallas, pero no es un secreto
criptográfico.
