# VCFB TV — Pizarra digital para Android TV

App **independiente** de Expo SDK 58 para el Android TV del gimnasio. Lleva dentro su
propio **receptor HTTP**: el teléfono le envía el WOD directo por el Wi-Fi del box, sin
PC, sin servidor y sin internet. La pizarra se ve a pantalla completa, sin scroll, con
tipografía adaptativa para leerla a 10–15 metros.

## Características

- **Landscape 16:9** forzado y pantalla inmersiva (sin barras).
- **Wakelock** con `expo-keep-awake`: la TV no entra en reposo durante la clase.
- **Columnas automáticas**: 1–3 columnas según el alto disponible, con letra grande; si el
  WOD excede la pantalla, se desplaza con las flechas del control remoto.
- **Receptor propio** en la TV (`POST /api/tv/wod` en el puerto `8765`): el móvil le
  escribe directo, sin backend intermedio.
- **Conserva el último WOD** en disco: si se reinicia la app o se cae el Wi-Fi, sigue
  en pantalla.
- **Configuración con el control remoto**: el engranaje ⚙ de la esquina muestra la
  dirección de la TV y permite reiniciar el receptor sin recompilar.
- **Temporizador Tabata / HIIT flotante** en la esquina inferior derecha: preparación,
  trabajo, descanso, rondas, play/pausa, reinicio, configuración con el control remoto y
  pitidos de cuenta regresiva/cambio de fase mediante audio nativo de Android.
- Identidad Victory CrossFit Box: `#0A0A0A`, `#171717`, `#E11D48`, texto blanco.
- **Android TV nativo**: Leanback launcher, banner TV y `usesCleartextTraffic` para
  HTTP en la red local.

## Requisitos

- Node.js 20+
- npm 10+ (este proyecto usa **solo npm**, no yarn)
- Android TV y teléfono en la misma red Wi-Fi
- Para compilar APK: JDK 17 + Android SDK, o EAS Build en la nube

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

## Usar la pizarra (sin recompilar)

1. Instala el APK en el Android TV y abre `VCFB-TV`.
2. La TV muestra su dirección, por ejemplo `http://192.168.1.80:8765`, y su clave de acceso.
3. En el móvil: **WODs → ⚙**, escribe esa dirección (o solo la IP; el puerto se
   completa solo) y la clave de acceso.
4. Pulsa **«📺 Enviar WOD de hoy a TV»**. La pizarra se actualiza al instante.
5. Con el control remoto, usa los botones de la esquina superior derecha: **− / +** para
   el zoom del WOD, **✕** para borrarlo y **⚙** para ver la dirección o reiniciar el receptor.
6. El **temporizador Tabata / HIIT** flota en la esquina inferior derecha. Usa **▶ / ❚❚**
   para iniciar o pausar, **↺** para reiniciar y el **⚙** del widget para ajustar
   preparación, trabajo, descanso y rondas. La duración total se recalcula en vivo.

Consejo: reserva una IP fija para la TV en el router para que la dirección no cambie.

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

## Cómo funciona

```text
VCFB-APP (móvil)
   │  POST http://IP_DE_LA_TV:8765/api/tv/wod
   ▼
VCFB-TV (Android TV)
   ├─ receptor HTTP local (módulo nativo tv-receiver)
   ├─ guarda el último WOD en disco
   └─ actualiza la pizarra al instante
```

Rutas del receptor:

| Método | Ruta | Uso |
|---|---|---|
| `GET` | `/api/health` | Comprobar que la TV responde |
| `GET` | `/api/tv/wod` | Leer el WOD actual |
| `POST` | `/api/tv/wod` | Enviar/actualizar el WOD |
| `DELETE` | `/api/tv/wod` | Borrar el WOD |

No hay WebSocket ni servidor externo: la TV es el receptor. Si más adelante quieres un
servidor central, el antiguo backend FastAPI sigue en `../backend/` como opción.

## Estructura

```text
tv/
├─ App.js                         arranque, keep-awake, inmersivo, receptor
├─ app.json                       orientación, cleartext, plugins
├─ eas.json                       perfil APK
├─ modules/tv-receiver/           módulo nativo: HTTP + persistencia + IP
├─ modules/tv-audio/              módulo nativo: pitidos con ToneGenerator
├─ plugins/withAndroidTv.js       Leanback, banner, landscape, cleartext
├─ src/
│  ├─ address.js                  formato de la dirección de la TV
│  ├─ receiver.js                 puente JS → módulo nativo
│  ├─ format.js                   fechas en español
│  ├─ layout.js                   columnas + fuente adaptativa
│  ├─ timer.js                    lógica pura del temporizador Tabata
│  ├─ audio.js                    puente JS → audio nativo (con fallback silencioso)
│  ├─ theme.js                    paleta Victory Box
│  └─ components/
│     ├─ WodBoard.js              pizarra sin scroll
│     ├─ TabataTimerWidget.js     widget flotante del temporizador
│     ├─ TabataSettingsModal.js   configuración D-Pad del temporizador
│     └─ SettingsOverlay.js       menú D-Pad
├─ assets/
│  ├─ icon.png
│  ├─ adaptive-icon.png
│  ├─ splash.png
│  └─ tv-banner.png               320×180 para el launcher de Android TV
└─ tests/                         address, layout y format
```

## Solución de problemas

| Problema | Solución |
|---|---|
| El móvil no conecta con la TV | Verifica que ambos están en el mismo Wi-Fi y usa la IP LAN que muestra la TV. |
| La TV no aparece | Algunos routers tienen «aislamiento de clientes» (AP isolation): desactívalo para la red del box. |
| HTTP bloqueado | La app fuerza `usesCleartextTraffic=true`; si usas un APK viejo, recompílalo. |
| No aparece en el launcher TV | Asegúrate de instalar el APK generado con el plugin `withAndroidTv`. |
| La IP de la TV cambia | Reserva una IP fija para la TV en el router. |
| El receptor no responde | Abre ⚙ en la TV y pulsa «Reiniciar receptor». |
| Texto cortado | Aumenta el espacio reduciendo bloques o usa 2 columnas; el layout ya ajusta la fuente. |

## Tests

```bash
cd tv
npm test
```

## Seguridad

Este APK está pensado para la red privada del box. El receptor no tiene autenticación:
cualquiera en esa Wi-Fi podría enviar un WOD. No expongas el puerto a Internet.
