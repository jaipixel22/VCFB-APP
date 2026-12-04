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
npm install
npm start
```

Abre el proyecto con Expo Go en el teléfono. La app funciona sin conexión después de la primera carga.

Pruebas:

```bash
npm test
```

## PIN local

- El PIN se deriva con PBKDF2-HMAC-SHA256 (100 000 iteraciones) y una sal aleatoria de 128 bits; nunca se guarda en texto plano. Se exigen al menos 6 dígitos.
- Se almacena únicamente en SecureStore. Los registros antiguos guardados en SQLite se migran al almacén seguro y se borran de la base de datos.
- La entrada usa un teclado numérico tipo pantalla de bloqueo. Si se conoce la longitud del PIN, se desbloquea automáticamente al completar los dígitos.
- «¿Olvidaste tu PIN?» permite restablecer el acceso. Si los datos estaban cifrados, no se pueden recuperar sin la clave; si no estaban cifrados, se conservan.

## Récords Máximos (RM)

La pestaña **RM** guarda los récords de cada atleta en dos secciones: **RM /
Levantamientos** y **Resistencia**. Incluye un catálogo editable con las pruebas
del box (Snatch, Clean & Jerk, Back Squat, 5K, Burpees...): puedes añadir,
editar, reordenar y archivar pruebas sin perder las marcas ya registradas.

- Selecciona **Box (todos)** para ver el consolidado o un atleta para editar sus
  marcas.
- Los valores aceptan el formato real de la pizarra: números (`62.5`), tiempos
  (`18'17"`, `20:28`) y anotaciones (`59/105`, `50 (Snatch)`).
- Todo se guarda en el almacén local cifrado y viaja dentro de los respaldos.
- El backend FastAPI expone el mismo modelo en `/api/rm` para consulta desde
  otros dispositivos del box.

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

## Pizarra digital en la TV (envío directo)

La app incluye un botón **«📺 Enviar WOD de hoy a TV»** en la pantalla de **WODs**. El WOD viaja **directo del teléfono a la TV** por el Wi-Fi del box: no hay PC, no hay servidor y no hace falta internet.

### Cómo funciona

```text
VCFB-APP (móvil)
   │  POST http://IP_DE_LA_TV:8765/api/tv/wod
   ▼
VCFB-TV (Android TV)
   - pequeño receptor HTTP dentro de la propia TV
   - guarda el último WOD en disco
   - actualiza la pizarra al instante
```

- La TV muestra en pantalla su dirección (por ejemplo `http://192.168.1.80:8765`) y una clave de acceso.
- El móvil envía el WOD una sola vez; la TV lo conserva aunque se reinicie.
- No hay WebSocket ni backend en el camino: la TV es el receptor.

### Puesta en marcha

1. Instala el APK de la TV en el Android TV del box (release `apk-tv-latest`).
2. Conecta la TV y el teléfono al **mismo Wi-Fi** del box.
3. Abre `VCFB-TV`: verás la dirección de la TV y su clave de acceso en pantalla.
4. En el móvil: **WODs → ⚙**, escribe esa dirección (o solo la IP; el puerto `8765` se añade solo) y la clave de acceso.
5. Pulsa **«📺 Enviar WOD de hoy a TV»**. La pizarra cambia al instante.

La configuración se guarda en SecureStore: solo hay que escribirla una vez.

### Compilar la app de Android TV

```powershell
cd tv
npm install
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleRelease
```

O con el workflow de GitHub Actions: cada cambio en `tv/**` publica el APK en el release `apk-tv-latest`.

### Solución de problemas

| Problema | Solución |
|---|---|
| El móvil no conecta con la TV | Comprueba que ambos están en el mismo Wi-Fi y que escribiste la IP que muestra la TV. |
| La TV no aparece | Algunos routers tienen «aislamiento de clientes» (AP isolation): desactívalo para la red del box. |
| La IP de la TV cambia | Reserva una IP fija para la TV en el router. |
| El botón dice que no hay WOD | Crea o edita primero el WOD con la fecha de hoy. |
| Puerto equivocado | La dirección del móvil debe incluir el puerto de la TV (`8765`); si escribes solo la IP, se añade solo. |

## Proyectos del repositorio

```text
backend/   FastAPI + WebSocket + SQLite (opcional, modo anterior con PC)
tv/        App Expo dedicada a Android TV (APK independiente, receptor directo)
```

`backend/` se conserva como alternativa para quien quiera un servidor central, pero **ya no es necesario** para usar la pizarra: el modo directo teléfono → TV es el flujo por defecto. Detalles en `backend/README.md` y `tv/README.md`.
