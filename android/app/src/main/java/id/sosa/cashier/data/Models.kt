package id.sosa.cashier.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

@Serializable
data class UserProfile(
    val id: String,
    @SerialName("full_name") val fullName: String = "Pengguna",
    val email: String = "",
    val role: String = "kasir",
    @SerialName("is_active") val isActive: Boolean = true,
    @SerialName("created_at") val createdAt: String = ""
)

@Serializable
data class ActivityLogRecord(
    val id: String = "",
    @SerialName("user_id") val userId: String? = null,
    @SerialName("user_name") val userName: String = "",
    @SerialName("user_role") val userRole: String = "kasir",
    val action: String = "",
    @SerialName("target_type") val targetType: String = "",
    @SerialName("target_id") val targetId: String? = null,
    val summary: String = "",
    @SerialName("created_at") val createdAt: String = ""
)

@Serializable
data class ServiceItem(
    val id: String,
    val name: String,
    val category: String = "Cleaning",
    val price: Int = 0,
    @SerialName("duration_hours") val durationHours: Int = 24,
    val description: String = "",
    val active: Boolean = true
)

@Serializable
data class OrderItemRecord(
    val id: String,
    @SerialName("order_id") val orderId: String,
    val brand: String,
    val color: String = "",
    val size: String = "-",
    val material: String = "Canvas",
    @SerialName("condition_note") val conditionNote: String = "",
    @SerialName("service_id") val serviceId: String? = null,
    @SerialName("service_name") val serviceName: String,
    @SerialName("add_on_ids") val addOnIds: List<String> = emptyList(),
    @SerialName("add_on_names") val addOnNames: List<String> = emptyList(),
    val price: Int = 0
)

@Serializable
data class OrderRecord(
    val id: String,
    @SerialName("invoice_no") val invoiceNo: String,
    @SerialName("customer_name") val customerName: String,
    @SerialName("customer_phone") val customerPhone: String = "",
    @SerialName("created_at") val createdAt: String = "",
    @SerialName("due_date") val dueDate: String = "",
    @SerialName("completed_at") val completedAt: String? = null,
    val status: String = "masuk",
    @SerialName("payment_status") val paymentStatus: String = "belum_bayar",
    @SerialName("payment_method") val paymentMethod: String = "qris",
    @SerialName("total_amount") val totalAmount: Int = 0,
    @SerialName("paid_amount") val paidAmount: Int = 0,
    val discount: Int = 0,
    @SerialName("is_express") val isExpress: Boolean = false,
    val notes: String = "",
    @SerialName("order_items") val items: List<OrderItemRecord> = emptyList()
)

@Serializable
data class ExpenseRecord(
    val id: String,
    val date: String = "",
    val category: String = "Operasional",
    val description: String,
    val amount: Int = 0
)

@Serializable
data class ShopSettingsRecord(
    val id: Int = 1,
    @SerialName("shop_name") val shopName: String = "SOSA",
    val tagline: String = "Kasir & Operasional Cuci Sepatu",
    val address: String = "[Alamat Toko Kamu]",
    val whatsapp: String = "081200000000",
    @SerialName("receipt_footer") val receiptFooter: String =
        "Simpan nota ini saat pengambilan. Garansi cuci ulang 24 jam setelah serah terima.",
    @SerialName("wa_template_receipt") val waTemplateReceipt: String =
        "Halo {nama}, terima kasih sudah order di {toko}. Nota {nota} untuk {sepatu}. Total {total}, sisa bayar {sisa}. Estimasi selesai {estimasi}.",
    @SerialName("wa_template_ready") val waTemplateReady: String =
        "Halo {nama}, sepatu kamu ({sepatu}) dengan nota {nota} sudah selesai dan siap diambil di {toko}. Sisa tagihan: {sisa}. Terima kasih.",
    @SerialName("printer_width") val printerWidth: String = "58mm",
    @SerialName("printer_auto_cut") val printerAutoCut: Boolean = true
)

@Serializable
data class AuthSession(
    @SerialName("access_token") val accessToken: String = "",
    @SerialName("refresh_token") val refreshToken: String = "",
    val user: AuthUser? = null
)

@Serializable
data class AuthUser(
    val id: String = "",
    val email: String = ""
)

object Formatters {
    private val idrFormat = NumberFormat.getCurrencyInstance(Locale("in", "ID")).apply {
        maximumFractionDigits = 0
    }

    fun idr(amount: Int): String = idrFormat.format(amount).replace("Rp", "Rp ")

    fun compactIdr(amount: Int): String {
        return when {
            amount >= 1_000_000 -> {
                val jt = amount / 1_000_000.0
                if (jt % 1.0 == 0.0) "Rp ${jt.toInt()} jt" else String.format(Locale.US, "Rp %.1f jt", jt)
            }
            amount >= 1_000 -> "Rp ${amount / 1_000} rb"
            else -> idr(amount)
        }
    }

    fun nowIso(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    fun daysFromNowIso(days: Int): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'17:00:00'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        val target = Date(System.currentTimeMillis() + days * 86_400_000L)
        return sdf.format(target)
    }

    fun shortDate(iso: String): String {
        if (iso.length < 10) return "-"
        return try {
            val inFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            val parsed = inFmt.parse(iso.substring(0, 10)) ?: return iso.substring(0, 10)
            SimpleDateFormat("d MMM yyyy", Locale("in", "ID")).format(parsed)
        } catch (_: Exception) {
            iso.substring(0, 10)
        }
    }

    fun isOverdue(order: OrderRecord): Boolean {
        if (order.status == "selesai" || order.status == "siap_diambil") return false
        if (order.dueDate.length < 10) return false
        return try {
            val inFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            val due = inFmt.parse(order.dueDate.substring(0, 10)) ?: return false
            val today = inFmt.parse(nowIso().substring(0, 10)) ?: return false
            due.before(today)
        } catch (_: Exception) {
            false
        }
    }

    fun statusLabel(status: String): String = when (status) {
        "masuk" -> "Masuk"
        "proses" -> "Proses Cuci"
        "drying_qc" -> "Drying / QC"
        "siap_diambil" -> "Siap Diambil"
        "selesai" -> "Selesai"
        else -> status
    }

    fun nextStatus(status: String): Pair<String, String>? = when (status) {
        "masuk" -> "proses" to "Mulai Cuci"
        "proses" -> "drying_qc" to "Kirim QC"
        "drying_qc" -> "siap_diambil" to "Siap Diambil"
        "siap_diambil" -> "selesai" to "Serah Terima"
        else -> null
    }

    fun paymentLabel(status: String): String = when (status) {
        "lunas" -> "Lunas"
        "dp" -> "DP"
        else -> "Belum Bayar"
    }

    fun paymentMethodLabel(method: String): String = when (method) {
        "qris" -> "QRIS"
        "transfer" -> "Transfer"
        else -> "Tunai"
    }

    fun normalizeWaPhone(phone: String): String {
        val digits = phone.filter { it.isDigit() }
        return when {
            digits.startsWith("0") -> "62${digits.drop(1)}"
            digits.startsWith("62") -> digits
            else -> "62$digits"
        }
    }

    fun buildWaMessage(template: String, order: OrderRecord, shopName: String): String {
        val remaining = (order.totalAmount - order.paidAmount).coerceAtLeast(0)
        val shoes = order.items.joinToString(", ") { "${it.brand} ${it.color} (${it.serviceName})" }
        return template
            .replace("{nama}", order.customerName)
            .replace("{nota}", order.invoiceNo)
            .replace("{toko}", shopName)
            .replace("{sepatu}", shoes.ifBlank { "sepatu" })
            .replace("{total}", idr(order.totalAmount))
            .replace("{sisa}", idr(remaining))
            .replace("{estimasi}", shortDate(order.dueDate))
    }

    fun generateInvoiceNo(existing: List<OrderRecord>): String {
        val prefix = "CS-${SimpleDateFormat("yyMMdd", Locale.US).format(Date())}"
        val seq = existing.count { it.invoiceNo.startsWith(prefix) } + 1
        return "$prefix-${seq.toString().padStart(3, '0')}"
    }
}
