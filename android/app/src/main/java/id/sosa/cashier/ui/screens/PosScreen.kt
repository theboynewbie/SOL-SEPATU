package id.sosa.cashier.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderItemRecord
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ServiceItem

private data class DraftShoe(
    val id: String,
    var brand: String = "",
    var color: String = "",
    var size: String = "42",
    var material: String = "Canvas",
    var conditionNote: String = "",
    var serviceId: String = "",
    var addOnIds: List<String> = emptyList()
)

private val MATERIALS = listOf("Canvas", "Suede", "Leather", "Nubuck", "Mesh / Knit", "Synthetic")

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PosScreen(
    existingOrders: List<OrderRecord>,
    services: List<ServiceItem>,
    isTablet: Boolean,
    onCreateOrder: (OrderRecord) -> Unit
) {
    val mainServices = remember(services) { services.filter { it.active && it.category != "Add-on" } }
    val addOns = remember(services) { services.filter { it.active && it.category == "Add-on" } }
    val defaultServiceId = mainServices.firstOrNull()?.id.orEmpty()

    var customerName by remember { mutableStateOf("") }
    var customerPhone by remember { mutableStateOf("") }
    var dueDays by remember { mutableStateOf("3") }
    var discountStr by remember { mutableStateOf("0") }
    var paymentStatus by remember { mutableStateOf("dp") }
    var paymentMethod by remember { mutableStateOf("qris") }
    var dpStr by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    var error by remember { mutableStateOf("") }

    val shoes = remember(defaultServiceId) {
        mutableStateListOf(DraftShoe(id = "d-${System.currentTimeMillis()}", serviceId = defaultServiceId))
    }

    fun itemPrice(shoe: DraftShoe): Int {
        val main = services.find { it.id == shoe.serviceId }?.price ?: 0
        val extra = shoe.addOnIds.sumOf { id -> services.find { it.id == id }?.price ?: 0 }
        return main + extra
    }

    val subtotal = shoes.sumOf { itemPrice(it) }
    val discount = (discountStr.toIntOrNull() ?: 0).coerceIn(0, subtotal)
    val total = (subtotal - discount).coerceAtLeast(0)
    val effectivePaid = when (paymentStatus) {
        "lunas" -> total
        "belum_bayar" -> 0
        else -> (dpStr.toIntOrNull() ?: (total / 2)).coerceIn(0, total)
    }

    fun submitOrder() {
        if (customerName.isBlank()) {
            error = "Nama pelanggan wajib diisi."
            return
        }
        if (shoes.any { it.brand.isBlank() || it.serviceId.isBlank() }) {
            error = "Setiap sepatu wajib memiliki merek dan layanan."
            return
        }
        error = ""
        val orderId = "ord-${System.currentTimeMillis()}"
        val items = shoes.mapIndexed { idx, s ->
            val srv = services.find { it.id == s.serviceId }
            val addonNames = s.addOnIds.mapNotNull { id -> services.find { it.id == id }?.name }
            OrderItemRecord(
                id = "itm-${System.currentTimeMillis()}-$idx",
                orderId = orderId,
                brand = s.brand.trim(),
                color = s.color.trim().ifBlank { "Tidak dicatat" },
                size = s.size.trim().ifBlank { "-" },
                material = s.material,
                conditionNote = s.conditionNote.trim(),
                serviceId = s.serviceId,
                serviceName = srv?.name ?: "Layanan",
                addOnIds = s.addOnIds,
                addOnNames = addonNames,
                price = itemPrice(s)
            )
        }
        val isExpress = shoes.any { s ->
            s.addOnIds.any { id ->
                services.find { it.id == id }?.name?.contains("express", ignoreCase = true) == true
            }
        }
        val order = OrderRecord(
            id = orderId,
            invoiceNo = Formatters.generateInvoiceNo(existingOrders),
            customerName = customerName.trim(),
            customerPhone = customerPhone.trim(),
            createdAt = Formatters.nowIso(),
            dueDate = Formatters.daysFromNowIso((dueDays.toIntOrNull() ?: 3).coerceAtLeast(1)),
            status = "masuk",
            paymentStatus = when {
                effectivePaid >= total && total > 0 -> "lunas"
                effectivePaid > 0 -> "dp"
                else -> "belum_bayar"
            },
            paymentMethod = paymentMethod,
            totalAmount = total,
            paidAmount = effectivePaid,
            discount = discount,
            isExpress = isExpress,
            notes = notes.trim(),
            items = items
        )
        onCreateOrder(order)
        customerName = ""
        customerPhone = ""
        discountStr = "0"
        dpStr = ""
        notes = ""
        shoes.clear()
        shoes.add(DraftShoe(id = "d-${System.currentTimeMillis()}", serviceId = defaultServiceId))
    }

    val formContent: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (error.isNotBlank()) {
                Text(error, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
            }
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Data Pelanggan", fontWeight = FontWeight.Bold)
                    OutlinedTextField(
                        value = customerName,
                        onValueChange = { customerName = it },
                        label = { Text("Nama Pelanggan *") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedTextField(
                            value = customerPhone,
                            onValueChange = { customerPhone = it },
                            label = { Text("Nomor WA") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                            singleLine = true,
                            modifier = Modifier.weight(1.6f)
                        )
                        OutlinedTextField(
                            value = dueDays,
                            onValueChange = { dueDays = it },
                            label = { Text("Estimasi (hari)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            singleLine = true,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            shoes.forEachIndexed { idx, shoe ->
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Sepatu #${idx + 1} (${Formatters.idr(itemPrice(shoe))})", fontWeight = FontWeight.Bold)
                            if (shoes.size > 1) {
                                IconButton(onClick = { shoes.removeAt(idx) }) {
                                    Icon(Icons.Outlined.Delete, contentDescription = "Hapus sepatu", tint = MaterialTheme.colorScheme.error)
                                }
                            }
                        }
                        OutlinedTextField(
                            value = shoe.brand,
                            onValueChange = { shoes[idx] = shoe.copy(brand = it) },
                            label = { Text("Merek & Model *") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            OutlinedTextField(
                                value = shoe.color,
                                onValueChange = { shoes[idx] = shoe.copy(color = it) },
                                label = { Text("Warna") },
                                singleLine = true,
                                modifier = Modifier.weight(1.4f)
                            )
                            OutlinedTextField(
                                value = shoe.size,
                                onValueChange = { shoes[idx] = shoe.copy(size = it) },
                                label = { Text("Ukuran") },
                                singleLine = true,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Text("Bahan", style = MaterialTheme.typography.labelMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            MATERIALS.forEach { mat ->
                                FilterChip(
                                    selected = shoe.material == mat,
                                    onClick = { shoes[idx] = shoe.copy(material = mat) },
                                    label = { Text(mat) }
                                )
                            }
                        }
                        Text("Paket Layanan *", style = MaterialTheme.typography.labelMedium)
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            mainServices.forEach { srv ->
                                FilterChip(
                                    selected = shoe.serviceId == srv.id,
                                    onClick = { shoes[idx] = shoe.copy(serviceId = srv.id) },
                                    label = { Text("${srv.name} (${Formatters.compactIdr(srv.price)})") }
                                )
                            }
                        }
                        if (addOns.isNotEmpty()) {
                            Text("Add-on", style = MaterialTheme.typography.labelMedium)
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                addOns.forEach { addon ->
                                    val selected = shoe.addOnIds.contains(addon.id)
                                    FilterChip(
                                        selected = selected,
                                        onClick = {
                                            val next = if (selected) shoe.addOnIds - addon.id else shoe.addOnIds + addon.id
                                            shoes[idx] = shoe.copy(addOnIds = next)
                                        },
                                        label = { Text("${addon.name} (+${Formatters.compactIdr(addon.price)})") }
                                    )
                                }
                            }
                        }
                        OutlinedTextField(
                            value = shoe.conditionNote,
                            onValueChange = { shoes[idx] = shoe.copy(conditionNote = it) },
                            label = { Text("Catatan Kondisi Awal") },
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            OutlinedButton(
                onClick = { shoes.add(DraftShoe(id = "d-${System.currentTimeMillis()}", serviceId = defaultServiceId)) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Icon(Icons.Outlined.Add, contentDescription = null)
                Text(" Tambah Pasang Sepatu")
            }
        }
    }

    val summaryContent: @Composable () -> Unit = {
        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Ringkasan & Pembayaran", fontWeight = FontWeight.Bold)
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Subtotal (${shoes.size} psg)")
                    Text(Formatters.idr(subtotal), fontWeight = FontWeight.SemiBold)
                }
                OutlinedTextField(
                    value = discountStr,
                    onValueChange = { discountStr = it },
                    label = { Text("Diskon (Rp)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Total Bayar", fontWeight = FontWeight.Bold)
                    Text(Formatters.idr(total), fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                }
                Text("Status Bayar", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("lunas" to "Lunas", "dp" to "DP", "belum_bayar" to "Nanti").forEach { (id, lbl) ->
                        FilterChip(
                            selected = paymentStatus == id,
                            onClick = { paymentStatus = id },
                            label = { Text(lbl) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                if (paymentStatus == "dp") {
                    OutlinedTextField(
                        value = dpStr,
                        onValueChange = { dpStr = it },
                        label = { Text("Nominal DP (kosong = 50%)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                Text("Metode Bayar", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("qris" to "QRIS", "tunai" to "Tunai", "transfer" to "Transfer").forEach { (id, lbl) ->
                        FilterChip(
                            selected = paymentMethod == id,
                            onClick = { paymentMethod = id },
                            label = { Text(lbl) },
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Catatan Order") },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Dibayar sekarang", style = MaterialTheme.typography.bodySmall)
                    Text(Formatters.idr(effectivePaid), fontWeight = FontWeight.Bold)
                }
                Button(
                    onClick = ::submitOrder,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp)
                ) {
                    Text("Simpan Order & Cetak Nota")
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Transaksi Baru (Kasir)", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        if (isTablet) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                Column(modifier = Modifier.weight(1.5f)) { formContent() }
                Column(modifier = Modifier.weight(1f)) { summaryContent() }
            }
        } else {
            formContent()
            summaryContent()
        }
        Spacer(Modifier.height(16.dp))
    }
}
