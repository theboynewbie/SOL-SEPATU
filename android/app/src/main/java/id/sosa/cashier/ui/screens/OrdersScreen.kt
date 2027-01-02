package id.sosa.cashier.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Chat
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Print
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ShopSettingsRecord
import id.sosa.cashier.ui.theme.AmberAccent
import id.sosa.cashier.ui.theme.EmeraldAccent
import id.sosa.cashier.ui.theme.RedDanger
import java.net.URLEncoder

@Composable
fun OrdersScreen(
    orders: List<OrderRecord>,
    settings: ShopSettingsRecord,
    pickupOnly: Boolean,
    canDelete: Boolean,
    isTablet: Boolean,
    onAdvanceStatus: (OrderRecord) -> Unit,
    onSettleAndComplete: (OrderRecord) -> Unit,
    onRecordPayment: (OrderRecord, addAmount: Int, method: String) -> Unit,
    onPrintOrder: (OrderRecord) -> Unit,
    onDeleteOrder: (OrderRecord) -> Unit
) {
    val context = LocalContext.current
    var searchQuery by remember { mutableStateOf("") }
    var filter by remember(pickupOnly) { mutableStateOf(if (pickupOnly) "siap_diambil" else "semua") }
    var deleteTarget by remember { mutableStateOf<OrderRecord?>(null) }
    var payTarget by remember { mutableStateOf<OrderRecord?>(null) }

    val filtered = remember(orders, filter, pickupOnly, searchQuery) {
        val q = searchQuery.trim().lowercase()
        orders.filter { order ->
            val matchFilter = when {
                pickupOnly -> order.status == "siap_diambil"
                filter == "semua" -> true
                filter == "terlambat" -> Formatters.isOverdue(order)
                else -> order.status == filter
            }
            val matchQuery = q.isEmpty() ||
                order.invoiceNo.lowercase().contains(q) ||
                order.customerName.lowercase().contains(q) ||
                order.customerPhone.lowercase().contains(q) ||
                order.items.any { it.brand.lowercase().contains(q) }
            matchFilter && matchQuery
        }.sortedWith(compareByDescending<OrderRecord> { it.isExpress }.thenBy { it.dueDate })
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = if (pickupOnly) "Pengambilan & Pelunasan" else "Antrean Order",
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold
        )

        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Cari nota, nama, WA, atau merek sepatu...") },
            leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        if (!pickupOnly) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                val tabs = listOf(
                    "semua" to "Semua (${orders.size})",
                    "masuk" to "Masuk (${orders.count { it.status == "masuk" }})",
                    "proses" to "Proses (${orders.count { it.status == "proses" }})",
                    "drying_qc" to "QC (${orders.count { it.status == "drying_qc" }})",
                    "siap_diambil" to "Siap (${orders.count { it.status == "siap_diambil" }})",
                    "selesai" to "Selesai (${orders.count { it.status == "selesai" }})",
                    "terlambat" to "Terlambat (${orders.count { Formatters.isOverdue(it) }})"
                )
                tabs.forEach { (id, label) ->
                    FilterChip(
                        selected = filter == id,
                        onClick = { filter = id },
                        label = { Text(label) }
                    )
                }
            }
        }

        if (filtered.isEmpty()) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Column(modifier = Modifier.padding(24.dp)) {
                    Text("Tidak ada order pada daftar ini", fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        if (pickupOnly) "Order dengan status Siap Diambil akan muncul di sini."
                        else "Ubah filter status atau buat transaksi baru.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(if (isTablet) 2 else 1),
                verticalArrangement = Arrangement.spacedBy(12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                modifier = Modifier.fillMaxSize()
            ) {
                items(filtered, key = { it.id }) { order ->
                    val remaining = (order.totalAmount - order.paidAmount).coerceAtLeast(0)
                    val overdue = Formatters.isOverdue(order)
                    val next = Formatters.nextStatus(order.status)

                    Card(
                        shape = RoundedCornerShape(10.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(order.customerName, fontWeight = FontWeight.Bold)
                                    Text(
                                        "${order.invoiceNo} | ${order.customerPhone.ifBlank { "Tanpa WA" }}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Text(
                                    text = Formatters.paymentLabel(order.paymentStatus),
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = when (order.paymentStatus) {
                                        "lunas" -> EmeraldAccent
                                        "dp" -> AmberAccent
                                        else -> RedDanger
                                    }
                                )
                            }

                            order.items.forEach { item ->
                                Text(
                                    "- ${item.brand} (${item.color}, ${item.size}) : ${item.serviceName}",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "Deadline: ${Formatters.shortDate(order.dueDate)}${if (overdue) " (Terlambat)" else ""}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (overdue) RedDanger else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    text = Formatters.idr(order.totalAmount),
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.Bold
                                )
                            }

                            if (remaining > 0) {
                                Text(
                                    text = "Sisa tagihan: ${Formatters.idr(remaining)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = AmberAccent,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 6.dp),
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                if (pickupOnly) {
                                    Button(
                                        onClick = { onSettleAndComplete(order) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Text(if (remaining > 0) "Lunasi & Serahkan" else "Serah Terima")
                                    }
                                } else if (next != null) {
                                    FilledTonalButton(
                                        onClick = { onAdvanceStatus(order) },
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Text(next.second)
                                    }
                                } else {
                                    Spacer(Modifier.weight(1f))
                                }

                                if (order.customerPhone.isNotBlank()) {
                                    IconButton(onClick = {
                                        val tpl = if (order.status == "siap_diambil") settings.waTemplateReady else settings.waTemplateReceipt
                                        val msg = Formatters.buildWaMessage(tpl, order, settings.shopName)
                                        val url = "https://wa.me/${Formatters.normalizeWaPhone(order.customerPhone)}?text=${URLEncoder.encode(msg, "UTF-8")}"
                                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                                    }) {
                                        Icon(Icons.Outlined.Chat, contentDescription = "Kirim WA", tint = EmeraldAccent)
                                    }
                                }

                                if (remaining > 0 && !pickupOnly) {
                                    IconButton(onClick = { payTarget = order }) {
                                        Icon(Icons.Outlined.Payments, contentDescription = "Catat bayar", tint = AmberAccent)
                                    }
                                }

                                IconButton(onClick = { onPrintOrder(order) }) {
                                    Icon(Icons.Outlined.Print, contentDescription = "Cetak nota")
                                }

                                if (canDelete && !pickupOnly) {
                                    IconButton(onClick = { deleteTarget = order }) {
                                        Icon(Icons.Outlined.Delete, contentDescription = "Hapus order", tint = RedDanger)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    payTarget?.let { target ->
        val rem = (target.totalAmount - target.paidAmount).coerceAtLeast(0)
        var amountStr by remember(target.id) { mutableStateOf(rem.toString()) }
        var method by remember(target.id) { mutableStateOf(target.paymentMethod) }
        AlertDialog(
            onDismissRequest = { payTarget = null },
            title = { Text("Catat Pembayaran") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("${target.invoiceNo} | ${target.customerName}")
                    Text("Sisa tagihan: ${Formatters.idr(rem)}", fontWeight = FontWeight.Bold, color = AmberAccent)
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it },
                        label = { Text("Nominal Bayar (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("qris" to "QRIS", "tunai" to "Tunai", "transfer" to "Transfer").forEach { (id, lbl) ->
                            FilterChip(selected = method == id, onClick = { method = id }, label = { Text(lbl) })
                        }
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    val add = (amountStr.toIntOrNull() ?: 0).coerceIn(0, rem)
                    if (add > 0) {
                        onRecordPayment(target, add, method)
                        payTarget = null
                    }
                }) { Text("Simpan Bayar") }
            },
            dismissButton = { TextButton(onClick = { payTarget = null }) { Text("Batal") } }
        )
    }

    deleteTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("Hapus Order?") },
            text = {
                Text("Order ${target.invoiceNo} milik ${target.customerName} akan dihapus permanen.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteOrder(target)
                        deleteTarget = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) {
                    Text("Ya, Hapus")
                }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text("Batal") }
            }
        )
    }
}
