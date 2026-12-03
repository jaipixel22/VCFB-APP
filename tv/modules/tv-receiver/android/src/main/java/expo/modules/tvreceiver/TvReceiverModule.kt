package expo.modules.tvreceiver

import android.content.Context
import android.util.Log
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.text.SimpleDateFormat
import java.util.Collections
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Receptor HTTP que corre dentro de la propia Android TV.
 *
 * El teléfono hace POST /api/tv/wod directamente contra la IP de la TV, sin
 * servidor intermedio. El último WOD se guarda en disco para sobrevivir
 * reinicios de la app.
 */
class TvReceiverModule : Module() {
  private var serverSocket: ServerSocket? = null
  private var serverThread: Thread? = null
  private var clientPool: ExecutorService? = null

  @Volatile private var running = false
  @Volatile private var listenPort = 0
  @Volatile private var latestJson: String? = null

  private val storageFile: File?
    get() = appContext.reactContext?.let { File(it.filesDir, "last_wod.json") }

  private val token: String by lazy {
    val context = appContext.reactContext
    if (context == null) {
      ""
    } else {
      val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.getString(TOKEN_KEY, null) ?: generateToken().also { generated ->
        prefs.edit().putString(TOKEN_KEY, generated).apply()
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("TvReceiver")

    AsyncFunction("start") { requestedPort: Int ->
      startServer(requestedPort)
    }

    AsyncFunction("stop") {
      stopServer()
      true
    }

    AsyncFunction("isRunning") {
      running
    }

    AsyncFunction("getPort") {
      listenPort
    }

    AsyncFunction("getAddress") {
      localIpv4Address() ?: ""
    }

    AsyncFunction("getLatest") {
      latest()
    }

    AsyncFunction("getToken") {
      token
    }

    AsyncFunction("clear") {
      clearLatest()
      true
    }

    OnDestroy {
      stopServer()
    }
  }

  private fun startServer(requestedPort: Int): Boolean {
    if (running) return true
    if (requestedPort !in 1024..65535) return false

    return try {
      val server = ServerSocket()
      server.reuseAddress = true
      server.bind(InetSocketAddress(requestedPort))
      val pool = Executors.newFixedThreadPool(MAX_CLIENTS)
      clientPool = pool
      serverSocket = server
      listenPort = requestedPort
      running = true

      serverThread = Thread({
        while (running) {
          val client = try {
            server.accept()
          } catch (error: Exception) {
            if (running) Log.w(TAG, "Fallo al aceptar conexion", error)
            running = false
            listenPort = 0
            serverSocket = null
            pool.shutdown()
            if (clientPool === pool) clientPool = null
            break
          }
          pool.execute { handleClient(client) }
        }
      }, "vcfb-tv-receiver").also { it.start() }

      true
    } catch (error: Exception) {
      Log.e(TAG, "No se pudo abrir el puerto $requestedPort", error)
      running = false
      listenPort = 0
      serverSocket = null
      clientPool?.shutdownNow()
      clientPool = null
      false
    }
  }

  private fun stopServer() {
    running = false
    listenPort = 0
    try {
      serverSocket?.close()
    } catch (_: Exception) {
      // Ignorado a proposito.
    }
    clientPool?.shutdownNow()
    clientPool = null
    serverSocket = null
    serverThread = null
  }

  private fun handleClient(client: Socket) {
    try {
      client.use { socket ->
        socket.soTimeout = 8000
        val input = socket.getInputStream()
        val headerText = readHeaders(input) ?: return@use
        val lines = headerText.split("\r\n")
        val requestLine = lines.firstOrNull() ?: return@use
        val parts = requestLine.split(" ")
        if (parts.size < 2) {
          respond(socket, 400, "{\"ok\":false,\"error\":\"bad request\"}")
          return@use
        }

        val method = parts[0].uppercase()
        val path = parts[1].substringBefore('?')
        val contentLength = lines
          .drop(1)
          .firstOrNull { it.lowercase().startsWith("content-length:") }
          ?.substringAfter(":")
          ?.trim()
          ?.toIntOrNull()
          ?.coerceIn(0, MAX_BODY)
          ?: 0

        val body = readBody(input, contentLength)

        if (path == "/api/tv/wod" && !isAuthorized(lines)) {
          respond(socket, 401, "{\"ok\":false,\"error\":\"unauthorized\"}")
          return@use
        }

        when {
          method == "OPTIONS" -> respond(socket, 204, "")
          method == "GET" && path == "/api/health" ->
            respond(socket, 200, "{\"ok\":true,\"service\":\"vcfb-tv\",\"port\":$listenPort}")
          method == "GET" && path == "/api/tv/wod" -> {
            val current = latest()
            if (current == null) {
              respond(socket, 200, "{\"ok\":true,\"wod\":null}")
            } else {
              respond(socket, 200, current)
            }
          }
          method == "POST" && path == "/api/tv/wod" -> {
            if (!isValidWod(body)) {
              respond(socket, 400, "{\"ok\":false,\"error\":\"wod invalido\"}")
            } else {
              saveLatest(body)
              respond(socket, 200, "{\"ok\":true}")
            }
          }
          method == "DELETE" && path == "/api/tv/wod" -> {
            clearLatest()
            respond(socket, 200, "{\"ok\":true}")
          }
          else -> respond(socket, 404, "{\"ok\":false,\"error\":\"not found\"}")
        }
      }
    } catch (error: Exception) {
      Log.w(TAG, "Error atendiendo cliente", error)
    }
  }

  private fun isAuthorized(lines: List<String>): Boolean {
    val expected = token.lowercase(Locale.ROOT)
    if (expected.isEmpty()) return false
    val supplied = lines
      .drop(1)
      .firstOrNull { it.substringBefore(':').trim().equals(TOKEN_HEADER, ignoreCase = true) }
      ?.substringAfter(':', "")
      ?.trim()
      ?.lowercase(Locale.ROOT)
      ?: return false
    return constantTimeEquals(supplied, expected)
  }

  private fun constantTimeEquals(left: String, right: String): Boolean {
    val a = left.toByteArray(Charsets.UTF_8)
    val b = right.toByteArray(Charsets.UTF_8)
    var diff = a.size xor b.size
    val length = maxOf(a.size, b.size)
    for (index in 0 until length) {
      diff = diff or (a.getOrElse(index) { 0.toByte() }.toInt() xor b.getOrElse(index) { 0.toByte() }.toInt())
    }
    return diff == 0
  }

  private fun generateToken(): String {
    val bytes = ByteArray(8)
    java.security.SecureRandom().nextBytes(bytes)
    return bytes.joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
  }

  private fun isValidWod(body: String): Boolean {
    if (body.isBlank()) return false
    return try {
      val json = JSONObject(body)
      val title = json.optString("title", "").trim()
      val date = json.optString("date", "").trim()
      if (title.isEmpty() || title.length > 200) return false
      if (!DATE_RE.matches(date) || !isValidIsoDate(date)) return false

      val blocks = json.optJSONArray("blocks") ?: return false
      if (blocks.length() < 1 || blocks.length() > 24) return false
      for (index in 0 until blocks.length()) {
        val block = blocks.optJSONObject(index) ?: return false
        val blockTitle = block.optString("title", "")
        val content = block.optString("content", "").trim()
        if (blockTitle.length > 80) return false
        if (content.isEmpty() || content.length > 5000) return false
      }
      true
    } catch (_: Exception) {
      false
    }
  }

  private fun isValidIsoDate(value: String): Boolean {
    return try {
      val format = SimpleDateFormat("yyyy-MM-dd", Locale.US)
      format.isLenient = false
      format.parse(value) != null
    } catch (_: Exception) {
      false
    }
  }

  @Synchronized
  private fun saveLatest(body: String) {
    latestJson = body
    val target = storageFile ?: return
    try {
      val temp = File(target.parentFile, "${target.name}.tmp")
      temp.writeText(body, Charsets.UTF_8)
      if (!temp.renameTo(target)) {
        target.delete()
        if (!temp.renameTo(target)) {
          temp.delete()
          Log.w(TAG, "No se pudo reemplazar el WOD persistido")
        }
      }
    } catch (error: Exception) {
      Log.w(TAG, "No se pudo persistir el WOD", error)
    }
  }

  @Synchronized
  private fun clearLatest() {
    latestJson = null
    try {
      storageFile?.delete()
    } catch (_: Exception) {
      // Ignorado: el archivo puede no existir.
    }
  }

  @Synchronized
  private fun latest(): String? {
    latestJson?.let { return it }
    val file = storageFile ?: return null
    return try {
      if (!file.exists()) return null
      val text = file.readText(Charsets.UTF_8)
      if (text.isBlank()) null else text.also { latestJson = it }
    } catch (_: Exception) {
      null
    }
  }

  private fun readHeaders(input: InputStream): String? {
    val buffer = ByteArrayOutputStream()
    var matched = 0

    while (true) {
      val value = input.read()
      if (value == -1) return null
      buffer.write(value)
      val byte = value.toByte()

      matched = when {
        byte == CR && matched == 0 -> 1
        byte == LF && matched == 1 -> 2
        byte == CR && matched == 2 -> 3
        byte == LF && matched == 3 -> 4
        byte == CR -> 1
        else -> 0
      }

      if (matched == 4) break
      if (buffer.size() > MAX_HEADERS) return null
    }

    return String(buffer.toByteArray(), Charsets.ISO_8859_1)
  }

  private fun readBody(input: InputStream, length: Int): String {
    if (length <= 0) return ""
    val data = ByteArray(length)
    var read = 0
    while (read < length) {
      val count = input.read(data, read, length - read)
      if (count <= 0) break
      read += count
    }
    return String(data, 0, read, Charsets.UTF_8)
  }

  private fun respond(socket: Socket, status: Int, body: String) {
    val payload = body.toByteArray(Charsets.UTF_8)
    val reason = when (status) {
      200 -> "OK"
      204 -> "No Content"
      400 -> "Bad Request"
      401 -> "Unauthorized"
      404 -> "Not Found"
      else -> "OK"
    }

    val header = buildString {
      append("HTTP/1.1 $status $reason\r\n")
      append("Content-Type: application/json; charset=utf-8\r\n")
      append("Content-Length: ${payload.size}\r\n")
      append("Cache-Control: no-store\r\n")
      append("Connection: close\r\n")
      append("\r\n")
    }

    val output = socket.getOutputStream()
    output.write(header.toByteArray(Charsets.ISO_8859_1))
    if (status != 204) output.write(payload)
    output.flush()
  }

  private fun localIpv4Address(): String? {
    return try {
      val addresses = Collections.list(NetworkInterface.getNetworkInterfaces())
        .flatMap { Collections.list(it.inetAddresses) }
        .filterIsInstance<Inet4Address>()
        .filter { !it.isLoopbackAddress }

      addresses.firstOrNull { it.isSiteLocalAddress }?.hostAddress
        ?: addresses.firstOrNull()?.hostAddress
    } catch (_: Exception) {
      null
    }
  }

  companion object {
    private const val TAG = "VcfbTvReceiver"
    private const val CR = 13.toByte()
    private const val LF = 10.toByte()
    private const val MAX_HEADERS = 64 * 1024
    private const val MAX_BODY = 1024 * 1024
    private const val MAX_CLIENTS = 8
    private val DATE_RE = Regex("^\\d{4}-\\d{2}-\\d{2}$")
    private const val TOKEN_HEADER = "X-VCFB-Token"
    private const val PREFS_NAME = "vcfb_tv_receiver"
    private const val TOKEN_KEY = "token"
  }
}
