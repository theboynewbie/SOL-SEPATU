package id.sosa.cashier.printer

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import id.sosa.cashier.R
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ShopSettingsRecord
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.UUID

data class PairedPrinter(
    val name: String,
    val address: String
)

object EscPosPrinter {
    private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    private const val ESC: Int = 0x1B
    private const val GS: Int = 0x1D
    private const val LF: Int = 0x0A
    private val logoRasterCache = mutableMapOf<String, ByteArray>()

    @SuppressLint("MissingPermission")
    fun getPairedDevices(context: Context): List<PairedPrinter> {
        val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        val adapter: BluetoothAdapter = manager?.adapter ?: return emptyList()
        if (!adapter.isEnabled) return emptyList()
        return adapter.bondedDevices
            ?.map { device: BluetoothDevice ->
                PairedPrinter(
                    name = device.name ?: "Printer Bluetooth",
                    address = device.address
                )
            }
            ?.sortedBy { it.name.lowercase() }
            ?: emptyList()
    }

    @SuppressLint("MissingPermission")
    suspend fun sendBytes(context: Context, macAddress: String, payload: ByteArray): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                val manager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
                val adapter = manager?.adapter
                    ?: return@withContext Result.failure(Exception("Bluetooth tidak tersedia di perangkat ini."))
                if (!adapter.isEnabled) {
                    return@withContext Result.failure(Exception("Aktifkan Bluetooth terlebih dahulu."))
                }
                val device = adapter.getRemoteDevice(macAddress)
                adapter.cancelDiscovery()
                val socket = device.createRfcommSocketToServiceRecord(SPP_UUID)
                socket.use { s ->
                    s.connect()
                    val out = s.outputStream
                    var offset = 0
                    val chunk = 512
                    while (offset < payload.size) {
                        val len = minOf(chunk, payload.size - offset)
                        out.write(payload, offset, len)
                        out.flush()
                        offset += len
                        Thread.sleep(15)
                    }
                    Thread.sleep(120)
                }
                Result.success(Unit)
            } catch (e: Exception) {
                Result.failure(Exception("Gagal cetak Bluetooth: ${e.message ?: "periksa koneksi printer."}"))
            }
        }

    private fun cleanAscii(text: String): String =
        text.replace(Regex("[^\\x20-\\x7E]"), " ").replace(Regex("\\s+"), " ").trim()

    private fun wrapText(text: String, width: Int): List<String> {
        val clean = cleanAscii(text)
        if (clean.isEmpty()) return emptyList()
        val lines = mutableListOf<String>()
        var current = ""
        for (word in clean.split(" ")) {
            if (current.isEmpty()) {
                current = word
            } else if (current.length + 1 + word.length <= width) {
                current = "$current $word"
            } else {
                lines.add(current)
                current = if (word.length > width) word.take(width) else word
            }
        }
        if (current.isNotEmpty()) lines.add(current)
        return lines
    }

    private fun cols(left: String, right: String, width: Int): String {
        val l = cleanAscii(left)
        val r = cleanAscii(right)
        val gap = width - l.length - r.length
        return if (gap >= 1) {
            l + " ".repeat(gap) + r
        } else {
            val maxL = (width - r.length - 1).coerceAtLeast(4)
            "${l.take(maxL)} $r"
        }
    }

    private fun buildLogoRaster(context: Context, paperWidth: String): ByteArray? {
        logoRasterCache[paperWidth]?.let { return it }
        return try {
            val raw = BitmapFactory.decodeResource(context.resources, R.drawable.sosa_logo)
                ?: return null
            val targetW = if (paperWidth == "80mm") 240 else 192
            val widthBytes = targetW / 8
            val targetH = (targetW * raw.height / raw.width.coerceAtLeast(1)).coerceAtLeast(8)

            val scaled = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(scaled)
            canvas.drawColor(Color.WHITE)
            val resized = Bitmap.createScaledBitmap(raw, targetW, targetH, true)
            canvas.drawBitmap(resized, 0f, 0f, null)

            val out = ByteArrayOutputStream()
            out.write(byteArrayOf(
                GS.toByte(), 0x76, 0x30, 0x00,
                (widthBytes and 0xFF).toByte(),
                ((widthBytes shr 8) and 0xFF).toByte(),
                (targetH and 0xFF).toByte(),
                ((targetH shr 8) and 0xFF).toByte()
            ))

            for (y in 0 until targetH) {
                for (xByte in 0 until widthBytes) {
                    var b = 0
                    for (bit in 0 until 8) {
                        val pixel = scaled.getPixel(xByte * 8 + bit, y)
                        val lum = (0.299 * Color.red(pixel) + 0.587 * Color.green(pixel) + 0.114 * Color.blue(pixel))
                        if (lum < 190) {
                            b = b or (0x80 shr bit)
                        }
                    }
                    out.write(b)
                }
            }
            out.write(LF)
            resized.recycle()
            scaled.recycle()
            raw.recycle()
            val bytes = out.toByteArray()
            logoRasterCache[paperWidth] = bytes
            bytes
        } catch (_: Exception) {
            null
        }
    }

    private fun ByteArrayOutputStream.cmd(vararg bytes: Int) {
        bytes.forEach { write(it) }
    }

    private fun ByteArrayOutputStream.line(text: String) {
        write(cleanAscii(text).toByteArray(Charsets.US_ASCII))
        write(LF)
    }

    fun buildReceipt(
        context: Context,
        order: OrderRecord,
        settings: ShopSettingsRecord,
        paperWidth: String = settings.printerWidth
    ): ByteArray {
        val width = if (paperWidth == "80mm") 48 else 32
        val remaining = (order.totalAmount - order.paidAmount).coerceAtLeast(0)
        val out = ByteArrayOutputStream()

        out.cmd(ESC, 0x40)
        out.cmd(ESC, 0x61, 1)
        val logo = buildLogoRaster(context, paperWidth)
        if (logo != null) {
            out.write(logo)
        } else {
            out.cmd(ESC, 0x45, 1)
            out.cmd(GS, 0x21, 0x11)
            out.line(settings.shopName.ifBlank { "SOSA" })
            out.cmd(GS, 0x21, 0x00)
            out.cmd(ESC, 0x45, 0)
        }
        wrapText(settings.tagline, width).forEach { out.line(it) }
        wrapText(settings.address, width).forEach { out.line(it) }
        if (settings.whatsapp.isNotBlank()) out.line("WA: ${settings.whatsapp}")

        out.cmd(ESC, 0x61, 0)
        out.line("-".repeat(width))
        out.line(cols("Nota", order.invoiceNo, width))
        out.line(cols("Masuk", Formatters.shortDate(order.createdAt), width))
        out.line(cols("Estimasi", Formatters.shortDate(order.dueDate), width))
        out.line(cols("Pelanggan", order.customerName, width))
        if (order.customerPhone.isNotBlank()) out.line(cols("No. WA", order.customerPhone, width))

        out.line("-".repeat(width))
        order.items.forEach { item ->
            out.cmd(ESC, 0x45, 1)
            out.line(cols("${item.brand} (${item.size})", Formatters.idr(item.price), width))
            out.cmd(ESC, 0x45, 0)
            wrapText("${item.serviceName}, ${item.material}, ${item.color}", width).forEach { out.line(it) }
            if (item.addOnNames.isNotEmpty()) {
                wrapText("Add-on: ${item.addOnNames.joinToString(", ")}", width).forEach { out.line(it) }
            }
            if (item.conditionNote.isNotBlank()) {
                wrapText("Kondisi: ${item.conditionNote}", width).forEach { out.line(it) }
            }
        }

        out.line("-".repeat(width))
        if (order.discount > 0) {
            out.line(cols("Diskon", "-${Formatters.idr(order.discount)}", width))
        }
        out.cmd(ESC, 0x45, 1)
        out.line(cols("TOTAL", Formatters.idr(order.totalAmount), width))
        out.cmd(ESC, 0x45, 0)
        out.line(cols("Dibayar (${Formatters.paymentMethodLabel(order.paymentMethod)})", Formatters.idr(order.paidAmount), width))
        out.line(cols("Sisa Bayar", Formatters.idr(remaining), width))
        out.line(cols("Status", Formatters.paymentLabel(order.paymentStatus), width))

        out.line("-".repeat(width))
        out.cmd(ESC, 0x61, 1)
        wrapText(settings.receiptFooter, width).forEach { out.line(it) }
        out.cmd(ESC, 0x64, 4)
        if (settings.printerAutoCut) out.cmd(GS, 0x56, 0x42, 0x00)
        return out.toByteArray()
    }

    fun buildLabels(
        context: Context,
        order: OrderRecord,
        settings: ShopSettingsRecord,
        paperWidth: String = settings.printerWidth
    ): ByteArray {
        val width = if (paperWidth == "80mm") 48 else 32
        val out = ByteArrayOutputStream()
        val logo = buildLogoRaster(context, paperWidth)

        out.cmd(ESC, 0x40)
        order.items.forEachIndexed { idx, item ->
            out.cmd(ESC, 0x61, 1)
            if (logo != null) out.write(logo)
            out.cmd(ESC, 0x45, 1)
            out.cmd(GS, 0x21, 0x11)
            out.line(order.invoiceNo)
            out.cmd(GS, 0x21, 0x00)
            out.cmd(ESC, 0x45, 0)
            out.line("${settings.shopName} | ${idx + 1}/${order.items.size}${if (order.isExpress) " [EXPRESS]" else ""}")
            out.cmd(ESC, 0x61, 0)
            out.line("-".repeat(width))
            out.cmd(ESC, 0x45, 1)
            out.line(order.customerName)
            out.cmd(ESC, 0x45, 0)
            out.line("${item.brand} (${item.size})")
            out.line("${item.color} | ${item.material}")
            out.line(item.serviceName)
            if (item.addOnNames.isNotEmpty()) {
                wrapText("+ ${item.addOnNames.joinToString(", ")}", width).forEach { out.line(it) }
            }
            out.line("-".repeat(width))
            out.line(cols("Deadline", Formatters.shortDate(order.dueDate), width))
            out.cmd(ESC, 0x64, 3)
            if (settings.printerAutoCut) out.cmd(GS, 0x56, 0x42, 0x00)
        }
        return out.toByteArray()
    }

    fun buildTestPrint(context: Context, settings: ShopSettingsRecord): ByteArray {
        val width = if (settings.printerWidth == "80mm") 48 else 32
        val out = ByteArrayOutputStream()
        out.cmd(ESC, 0x40)
        out.cmd(ESC, 0x61, 1)
        buildLogoRaster(context, settings.printerWidth)?.let { out.write(it) }
        out.line("TES CETAK PRINTER THERMAL")
        out.line("Kertas: ${settings.printerWidth} ($width kol)")
        out.cmd(ESC, 0x61, 0)
        out.line("-".repeat(width))
        out.line(cols("Status", "TERHUBUNG", width))
        out.line(cols("Aplikasi", "SOSA Cashier Android", width))
        out.line("-".repeat(width))
        out.cmd(ESC, 0x61, 1)
        out.line("Siap mencetak nota kasir.")
        out.cmd(ESC, 0x64, 4)
        if (settings.printerAutoCut) out.cmd(GS, 0x56, 0x42, 0x00)
        return out.toByteArray()
    }
}
