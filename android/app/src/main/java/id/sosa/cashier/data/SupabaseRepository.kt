package id.sosa.cashier.data

import android.content.Context
import id.sosa.cashier.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

class SupabaseRepository(context: Context) {

    private val prefs = context.getSharedPreferences("sosa_cashier_prefs", Context.MODE_PRIVATE)
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        isLenient = true
    }
    private val http = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .build()

    private val baseUrl = BuildConfig.SUPABASE_URL.trimEnd('/')
    private val apiKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY
    private val jsonMedia = "application/json; charset=utf-8".toMediaType()

    var accessToken: String
        get() = prefs.getString("access_token", "") ?: ""
        set(value) { prefs.edit().putString("access_token", value).apply() }

    var refreshToken: String
        get() = prefs.getString("refresh_token", "") ?: ""
        set(value) { prefs.edit().putString("refresh_token", value).apply() }

    var userId: String
        get() = prefs.getString("user_id", "") ?: ""
        set(value) { prefs.edit().putString("user_id", value).apply() }

    var isDarkTheme: Boolean
        get() = prefs.getBoolean("dark_theme", true)
        set(value) { prefs.edit().putBoolean("dark_theme", value).apply() }

    var savedPrinterAddress: String
        get() = prefs.getString("printer_address", "") ?: ""
        set(value) { prefs.edit().putString("printer_address", value).apply() }

    var savedPrinterName: String
        get() = prefs.getString("printer_name", "") ?: ""
        set(value) { prefs.edit().putString("printer_name", value).apply() }

    fun saveCachedProfile(profile: UserProfile) {
        try {
            prefs.edit().putString("cached_profile", json.encodeToString(profile)).apply()
        } catch (_: Exception) {}
    }

    fun getCachedProfile(): UserProfile? {
        return try {
            val raw = prefs.getString("cached_profile", null) ?: return null
            json.decodeFromString<UserProfile>(raw)
        } catch (_: Exception) {
            null
        }
    }

    fun saveCachedSnapshot(
        orders: List<OrderRecord>,
        services: List<ServiceItem>,
        settings: ShopSettingsRecord
    ) {
        try {
            prefs.edit()
                .putString("cached_orders", json.encodeToString(orders))
                .putString("cached_services", json.encodeToString(services))
                .putString("cached_settings", json.encodeToString(settings))
                .apply()
        } catch (_: Exception) {}
    }

    fun getCachedOrders(): List<OrderRecord> = try {
        val raw = prefs.getString("cached_orders", null) ?: return emptyList()
        json.decodeFromString(raw)
    } catch (_: Exception) { emptyList() }

    fun getCachedServices(): List<ServiceItem> = try {
        val raw = prefs.getString("cached_services", null) ?: return emptyList()
        json.decodeFromString(raw)
    } catch (_: Exception) { emptyList() }

    fun getCachedSettings(): ShopSettingsRecord = try {
        val raw = prefs.getString("cached_settings", null) ?: return ShopSettingsRecord()
        json.decodeFromString(raw)
    } catch (_: Exception) { ShopSettingsRecord() }

    fun hasSession(): Boolean = accessToken.isNotBlank() && userId.isNotBlank()

    fun clearSession() {
        prefs.edit()
            .remove("access_token")
            .remove("refresh_token")
            .remove("user_id")
            .remove("cached_profile")
            .remove("cached_orders")
            .remove("cached_services")
            .remove("cached_settings")
            .apply()
    }

    private fun authBuilder(url: String): Request.Builder {
        val builder = Request.Builder()
            .url(url)
            .header("apikey", apiKey)
            .header("Content-Type", "application/json")
        if (accessToken.isNotBlank()) {
            builder.header("Authorization", "Bearer $accessToken")
        }
        return builder
    }

    private fun extractError(body: String, fallback: String): String {
        return try {
            val obj = json.parseToJsonElement(body).jsonObject
            obj["error_description"]?.jsonPrimitive?.content
                ?: obj["msg"]?.jsonPrimitive?.content
                ?: obj["message"]?.jsonPrimitive?.content
                ?: obj["error"]?.jsonPrimitive?.content
                ?: fallback
        } catch (_: Exception) {
            fallback
        }
    }

    suspend fun signIn(email: String, password: String): Result<UserProfile> =
        withContext(Dispatchers.IO) {
            try {
                val payload = buildJsonObject {
                    put("email", email.trim())
                    put("password", password)
                }.toString()

                val req = Request.Builder()
                    .url("$baseUrl/auth/v1/token?grant_type=password")
                    .header("apikey", apiKey)
                    .header("Content-Type", "application/json")
                    .post(payload.toRequestBody(jsonMedia))
                    .build()

                http.newCall(req).execute().use { resp ->
                    val body = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(body, "Email atau password salah."))
                        )
                    }
                    val session = json.decodeFromString<AuthSession>(body)
                    accessToken = session.accessToken
                    refreshToken = session.refreshToken
                    userId = session.user?.id.orEmpty()
                    val profile = fetchMyProfile().getOrElse {
                        UserProfile(
                            id = userId,
                            fullName = email.substringBefore("@"),
                            email = email.trim(),
                            role = "owner"
                        )
                    }
                    Result.success(profile)
                }
            } catch (e: Exception) {
                Result.failure(Exception(e.message ?: "Gagal terhubung ke server."))
            }
        }

    suspend fun signUp(fullName: String, email: String, password: String): Result<String> =
        withContext(Dispatchers.IO) {
            try {
                val payload = buildJsonObject {
                    put("email", email.trim())
                    put("password", password)
                    put("data", buildJsonObject { put("full_name", fullName.trim()) })
                }.toString()

                val req = Request.Builder()
                    .url("$baseUrl/auth/v1/signup")
                    .header("apikey", apiKey)
                    .header("Content-Type", "application/json")
                    .post(payload.toRequestBody(jsonMedia))
                    .build()

                http.newCall(req).execute().use { resp ->
                    val body = resp.body?.string().orEmpty()
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(body, "Gagal membuat akun."))
                        )
                    }
                    Result.success("Akun dibuat. Silakan cek email verifikasi (jika aktif) lalu masuk.")
                }
            } catch (e: Exception) {
                Result.failure(Exception(e.message ?: "Gagal membuat akun."))
            }
        }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        try {
            if (accessToken.isNotBlank()) {
                val req = authBuilder("$baseUrl/auth/v1/logout")
                    .post("{}".toRequestBody(jsonMedia))
                    .build()
                http.newCall(req).execute().close()
            }
        } catch (_: Exception) {
            // Clear local token regardless of network failure.
        } finally {
            clearSession()
        }
    }

    suspend fun fetchMyProfile(): Result<UserProfile> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder(
                "$baseUrl/rest/v1/profiles?id=eq.$userId&select=id,full_name,email,role,is_active"
            ).get().build()

            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(Exception(extractError(body, "Sesi berakhir.")))
                }
                val list = json.decodeFromString<List<UserProfile>>(body)
                val first = list.firstOrNull()
                    ?: return@withContext Result.failure(Exception("Profil akun belum terdaftar."))
                Result.success(first)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchOrders(): Result<List<OrderRecord>> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder(
                "$baseUrl/rest/v1/orders?select=id,invoice_no,customer_name,customer_phone,created_at,due_date,completed_at,status,payment_status,payment_method,total_amount,paid_amount,discount,is_express,notes,order_items(id,order_id,brand,color,size,material,condition_note,service_id,service_name,add_on_ids,add_on_names,price)&order=created_at.desc&limit=250"
            ).get().build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(Exception(extractError(body, "Gagal memuat order.")))
                }
                Result.success(json.decodeFromString(body))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun createOrder(order: OrderRecord): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val orderBody = buildJsonObject {
                put("id", order.id)
                put("invoice_no", order.invoiceNo)
                put("customer_name", order.customerName)
                put("customer_phone", order.customerPhone)
                put("created_at", order.createdAt)
                put("due_date", order.dueDate)
                put("status", order.status)
                put("payment_status", order.paymentStatus)
                put("payment_method", order.paymentMethod)
                put("total_amount", order.totalAmount)
                put("paid_amount", order.paidAmount)
                put("discount", order.discount)
                put("is_express", order.isExpress)
                put("notes", order.notes)
                if (userId.isNotBlank()) put("created_by", userId)
            }.toString()

            val orderReq = authBuilder("$baseUrl/rest/v1/orders")
                .header("Prefer", "return=minimal")
                .post(orderBody.toRequestBody(jsonMedia))
                .build()

            http.newCall(orderReq).execute().use { resp ->
                if (!resp.isSuccessful) {
                    val err = resp.body?.string().orEmpty()
                    return@withContext Result.failure(Exception(extractError(err, "Gagal menyimpan order.")))
                }
            }

            if (order.items.isNotEmpty()) {
                val itemsArray = buildJsonArray {
                    order.items.forEach { item ->
                        add(buildJsonObject {
                            put("id", item.id)
                            put("order_id", order.id)
                            put("brand", item.brand)
                            put("color", item.color)
                            put("size", item.size)
                            put("material", item.material)
                            put("condition_note", item.conditionNote)
                            item.serviceId?.let { put("service_id", it) }
                            put("service_name", item.serviceName)
                            put("add_on_ids", buildJsonArray { item.addOnIds.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
                            put("add_on_names", buildJsonArray { item.addOnNames.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
                            put("price", item.price)
                        })
                    }
                }.toString()

                val itemsReq = authBuilder("$baseUrl/rest/v1/order_items")
                    .header("Prefer", "return=minimal")
                    .post(itemsArray.toRequestBody(jsonMedia))
                    .build()

                http.newCall(itemsReq).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        val err = resp.body?.string().orEmpty()
                        return@withContext Result.failure(Exception(extractError(err, "Gagal menyimpan detail sepatu.")))
                    }
                }
            }

            Result.success(Unit)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateOrder(orderId: String, patch: JsonObject): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                val req = authBuilder("$baseUrl/rest/v1/orders?id=eq.$orderId")
                    .header("Prefer", "return=minimal")
                    .patch(patch.toString().toRequestBody(jsonMedia))
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(resp.body?.string().orEmpty(), "Gagal update order."))
                        )
                    }
                    Result.success(Unit)
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun deleteOrder(orderId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/orders?id=eq.$orderId")
                .delete()
                .build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Hanya Owner yang dapat menghapus order."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchServices(): Result<List<ServiceItem>> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/services?select=*&order=category.asc,name.asc")
                .get()
                .build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(Exception(extractError(body, "Gagal memuat layanan.")))
                }
                Result.success(json.decodeFromString(body))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun upsertService(service: ServiceItem): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val body = json.encodeToString(service)
            val req = authBuilder("$baseUrl/rest/v1/services")
                .header("Prefer", "resolution=merge-duplicates,return=minimal")
                .post(body.toRequestBody(jsonMedia))
                .build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Gagal menyimpan layanan."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteService(serviceId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/services?id=eq.$serviceId").delete().build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Gagal menghapus layanan."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchExpenses(): Result<List<ExpenseRecord>> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/expenses?select=*&order=date.desc").get().build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.success(emptyList())
                }
                Result.success(json.decodeFromString(body))
            }
        } catch (_: Exception) {
            Result.success(emptyList())
        }
    }

    suspend fun addExpense(expense: ExpenseRecord): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val payload = buildJsonObject {
                put("id", expense.id)
                put("date", expense.date)
                put("category", expense.category)
                put("description", expense.description)
                put("amount", expense.amount)
                if (userId.isNotBlank()) put("created_by", userId)
            }.toString()
            val req = authBuilder("$baseUrl/rest/v1/expenses")
                .header("Prefer", "return=minimal")
                .post(payload.toRequestBody(jsonMedia))
                .build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Gagal mencatat pengeluaran."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun deleteExpense(expenseId: String): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/expenses?id=eq.$expenseId").delete().build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Gagal menghapus pengeluaran."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchSettings(): Result<ShopSettingsRecord> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder("$baseUrl/rest/v1/shop_settings?id=eq.1&select=*").get().build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.success(ShopSettingsRecord())
                }
                val list = json.decodeFromString<List<ShopSettingsRecord>>(body)
                Result.success(list.firstOrNull() ?: ShopSettingsRecord())
            }
        } catch (_: Exception) {
            Result.success(ShopSettingsRecord())
        }
    }

    suspend fun saveSettings(settings: ShopSettingsRecord): Result<Unit> = withContext(Dispatchers.IO) {
        try {
            val payload = json.encodeToString(settings.copy(id = 1))
            val req = authBuilder("$baseUrl/rest/v1/shop_settings")
                .header("Prefer", "resolution=merge-duplicates,return=minimal")
                .post(payload.toRequestBody(jsonMedia))
                .build()
            http.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(
                        Exception(extractError(resp.body?.string().orEmpty(), "Gagal menyimpan pengaturan."))
                    )
                }
                Result.success(Unit)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchAllProfiles(): Result<List<UserProfile>> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder(
                "$baseUrl/rest/v1/profiles?select=id,full_name,email,role,is_active,created_at&order=created_at.asc"
            ).get().build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    return@withContext Result.failure(Exception(extractError(body, "Gagal memuat user.")))
                }
                Result.success(json.decodeFromString(body))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun updateProfile(targetId: String, role: String, isActive: Boolean): Result<Unit> =
        withContext(Dispatchers.IO) {
            try {
                val payload = buildJsonObject {
                    put("role", role)
                    put("is_active", isActive)
                    put("updated_at", Formatters.nowIso())
                }.toString()
                val req = authBuilder("$baseUrl/rest/v1/profiles?id=eq.$targetId")
                    .header("Prefer", "return=minimal")
                    .patch(payload.toRequestBody(jsonMedia))
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(resp.body?.string().orEmpty(), "Gagal update user."))
                        )
                    }
                    Result.success(Unit)
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun fetchActivityLogs(): Result<List<ActivityLogRecord>> = withContext(Dispatchers.IO) {
        try {
            val req = authBuilder(
                "$baseUrl/rest/v1/activity_logs?select=*&order=created_at.desc&limit=30"
            ).get().build()
            http.newCall(req).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) return@withContext Result.success(emptyList())
                Result.success(json.decodeFromString(body))
            }
        } catch (_: Exception) {
            Result.success(emptyList())
        }
    }

    suspend fun updateCustomerOrders(orderIds: List<String>, name: String, phone: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            if (orderIds.isEmpty()) return@withContext Result.success(Unit)
            try {
                val idList = orderIds.joinToString(",")
                val patch = buildJsonObject {
                    put("customer_name", name)
                    put("customer_phone", phone)
                    put("updated_at", Formatters.nowIso())
                }.toString()
                val req = authBuilder("$baseUrl/rest/v1/orders?id=in.($idList)")
                    .header("Prefer", "return=minimal")
                    .patch(patch.toRequestBody(jsonMedia))
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(resp.body?.string().orEmpty(), "Gagal update pelanggan."))
                        )
                    }
                    Result.success(Unit)
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }

    suspend fun deleteCustomerOrders(orderIds: List<String>): Result<Unit> =
        withContext(Dispatchers.IO) {
            if (orderIds.isEmpty()) return@withContext Result.success(Unit)
            try {
                val idList = orderIds.joinToString(",")
                val req = authBuilder("$baseUrl/rest/v1/orders?id=in.($idList)")
                    .delete()
                    .build()
                http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) {
                        return@withContext Result.failure(
                            Exception(extractError(resp.body?.string().orEmpty(), "Gagal hapus pelanggan."))
                        )
                    }
                    Result.success(Unit)
                }
            } catch (e: Exception) {
                Result.failure(e)
            }
        }
}
