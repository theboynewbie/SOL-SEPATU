package id.sosa.cashier.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Chat
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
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
import id.sosa.cashier.data.ActivityLogRecord
import id.sosa.cashier.data.ExpenseRecord
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.UserProfile
import id.sosa.cashier.ui.theme.AmberAccent
import id.sosa.cashier.ui.theme.BluePrimaryDark
import id.sosa.cashier.ui.theme.EmeraldAccent
import id.sosa.cashier.ui.theme.RedDanger

data class CustomerSummary(
    val key: String,
    val name: String,
    val phone: String,
    val orderIds: List<String>,
    val totalSpent: Int,
    val lastOrderAt: String
)

private fun customerKey(name: String, phone: String): String =
    "${name.trim().lowercase()}|${phone.trim()}"

@Composable
fun CustomersScreen(
    orders: List<OrderRecord>,
    canDelete: Boolean,
    onUpdateCustomer: (orderIds: List<String>, name: String, phone: String) -> Unit,
    onDeleteCustomer: (orderIds: List<String>) -> Unit
) {
    val context = LocalContext.current
    var query by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<CustomerSummary?>(null) }
    var deleteTarget by remember { mutableStateOf<CustomerSummary?>(null) }

    val customers = remember(orders, query) {
        val grouped = orders.groupBy { customerKey(it.customerName, it.customerPhone) }
        val q = query.trim().lowercase()
        grouped.map { (key, list) ->
            val first = list.first()
            CustomerSummary(
                key = key,
                name = first.customerName,
                phone = first.customerPhone,
                orderIds = list.map { it.id },
                totalSpent = list.sumOf { it.totalAmount },
                lastOrderAt = list.maxOfOrNull { it.createdAt } ?: ""
            )
        }.filter {
            q.isEmpty() || it.name.lowercase().contains(q) || it.phone.lowercase().contains(q)
        }.sortedByDescending { it.totalSpent }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text("Data Pelanggan", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Cari nama atau nomor WA...") },
                leadingIcon = { Icon(Icons.Outlined.Search, contentDescription = null) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        }

        if (customers.isEmpty()) {
            item {
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Text(
                        "Belum ada data pelanggan.",
                        modifier = Modifier.padding(20.dp),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        } else {
            items(customers, key = { it.key }) { cust ->
                Card(
                    shape = RoundedCornerShape(10.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(cust.name, fontWeight = FontWeight.Bold)
                            Text(
                                "${cust.phone.ifBlank { "Tanpa WA" }} | ${cust.orderIds.size}x order",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                "${Formatters.idr(cust.totalSpent)} | Terakhir ${Formatters.shortDate(cust.lastOrderAt)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        Row {
                            if (cust.phone.isNotBlank()) {
                                IconButton(onClick = {
                                    val url = "https://wa.me/${Formatters.normalizeWaPhone(cust.phone)}"
                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                                }) {
                                    Icon(Icons.Outlined.Chat, contentDescription = "Chat WA", tint = EmeraldAccent)
                                }
                            }
                            IconButton(onClick = { editing = cust }) {
                                Icon(Icons.Outlined.Edit, contentDescription = "Edit pelanggan")
                            }
                            if (canDelete) {
                                IconButton(onClick = { deleteTarget = cust }) {
                                    Icon(Icons.Outlined.Delete, contentDescription = "Hapus pelanggan", tint = RedDanger)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    editing?.let { cust ->
        var name by remember(cust.key) { mutableStateOf(cust.name) }
        var phone by remember(cust.key) { mutableStateOf(cust.phone) }
        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text("Edit Pelanggan") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Nama Pelanggan") }, singleLine = true)
                    OutlinedTextField(
                        value = phone,
                        onValueChange = { phone = it },
                        label = { Text("Nomor WA") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                        singleLine = true
                    )
                    Text(
                        "Akan memperbarui ${cust.orderIds.size} riwayat order.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    if (name.isNotBlank()) {
                        onUpdateCustomer(cust.orderIds, name.trim(), phone.trim())
                        editing = null
                    }
                }) { Text("Simpan") }
            },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("Batal") } }
        )
    }

    deleteTarget?.let { cust ->
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("Hapus Pelanggan?") },
            text = { Text("${cust.name} beserta ${cust.orderIds.size} riwayat order akan dihapus permanen.") },
            confirmButton = {
                Button(
                    onClick = {
                        onDeleteCustomer(cust.orderIds)
                        deleteTarget = null
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)
                ) { Text("Ya, Hapus") }
            },
            dismissButton = { TextButton(onClick = { deleteTarget = null }) { Text("Batal") } }
        )
    }
}

@Composable
fun ReportsScreen(
    orders: List<OrderRecord>,
    expenses: List<ExpenseRecord>
) {
    val context = LocalContext.current
    val grossOrders = orders.sumOf { it.totalAmount }
    val cashIn = orders.sumOf { it.paidAmount }
    val totalExpenses = expenses.sumOf { it.amount }
    val netCash = cashIn - totalExpenses
    val receivable = (grossOrders - cashIn).coerceAtLeast(0)

    val byMethod = listOf("qris", "tunai", "transfer").map { method ->
        val amount = orders.filter { it.paymentMethod == method }.sumOf { it.paidAmount }
        Triple(Formatters.paymentMethodLabel(method), amount, if (cashIn > 0) amount.toFloat() / cashIn else 0f)
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Laporan & Laba Rugi", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Button(onClick = {
                    val header = "Nota,Tanggal,Pelanggan,No WA,Status,Pembayaran,Metode,Total,Dibayar"
                    val rows = orders.joinToString("\n") { o ->
                        "${o.invoiceNo},${o.createdAt.take(10)},\"${o.customerName.replace("\"", "\"\"")}\",${o.customerPhone},${o.status},${o.paymentStatus},${o.paymentMethod},${o.totalAmount},${o.paidAmount}"
                    }
                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/csv"
                        putExtra(Intent.EXTRA_SUBJECT, "Laporan SOSA Cashier")
                        putExtra(Intent.EXTRA_TEXT, "$header\n$rows")
                    }
                    context.startActivity(Intent.createChooser(shareIntent, "Bagikan Laporan CSV"))
                }) {
                    Icon(Icons.Outlined.Share, contentDescription = null)
                    Text(" CSV")
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    SummaryBox("Total Order", Formatters.idr(grossOrders), MaterialTheme.colorScheme.onSurface, Modifier.weight(1f))
                    SummaryBox("Kas Masuk", Formatters.idr(cashIn), EmeraldAccent, Modifier.weight(1f))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    SummaryBox("Pengeluaran", Formatters.idr(totalExpenses), RedDanger, Modifier.weight(1f))
                    SummaryBox("Kas Bersih", Formatters.idr(netCash), BluePrimaryDark, Modifier.weight(1f))
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Penerimaan per Metode Pembayaran", fontWeight = FontWeight.Bold)
                    byMethod.forEach { (label, amount, ratio) ->
                        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(label, fontWeight = FontWeight.Medium)
                                Text("${Formatters.idr(amount)} (${(ratio * 100).toInt()}%)", fontWeight = FontWeight.Bold)
                            }
                            LinearProgressIndicator(
                                progress = { ratio },
                                modifier = Modifier.fillMaxWidth().height(8.dp)
                            )
                        }
                    }
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Piutang / Sisa Belum Lunas", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(6.dp))
                    Text(Formatters.idr(receivable), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = AmberAccent)
                    Text(
                        "${orders.count { it.paidAmount < it.totalAmount }} order masih berstatus DP atau Belum Bayar.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

@Composable
private fun SummaryBox(title: String, value: String, valueColor: androidx.compose.ui.graphics.Color, modifier: Modifier) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(modifier = Modifier.padding(14.dp)) {
            Text(title, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(6.dp))
            Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = valueColor)
        }
    }
}

@Composable
fun UsersScreen(
    currentUser: UserProfile,
    users: List<UserProfile>,
    logs: List<ActivityLogRecord>,
    onUpdateUser: (UserProfile, role: String, isActive: Boolean) -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text("Manajemen User & Log", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(
                "Kelola role Owner, Kasir, dan Teknisi. Untuk tambah akun staf baru, gunakan menu Manajemen User di Web (sosa.muiscloud.my.id).",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        items(users, key = { it.id }) { user ->
            val isSelf = user.id == currentUser.id
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("${user.fullName}${if (isSelf) " (Anda)" else ""}", fontWeight = FontWeight.Bold)
                            Text(user.email, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        FilterChip(
                            selected = user.isActive,
                            onClick = { if (!isSelf) onUpdateUser(user, user.role, !user.isActive) },
                            label = { Text(if (user.isActive) "Aktif" else "Nonaktif") }
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("owner" to "Owner", "kasir" to "Kasir", "teknisi" to "Teknisi").forEach { (r, label) ->
                            FilterChip(
                                selected = user.role == r,
                                onClick = { onUpdateUser(user, r, user.isActive) },
                                label = { Text(label) }
                            )
                        }
                    }
                }
            }
        }

        item {
            Spacer(Modifier.height(6.dp))
            Text("Riwayat Aktivitas Terbaru", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        }

        if (logs.isEmpty()) {
            item {
                Text("Belum ada log aktivitas tercatat.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        } else {
            items(logs) { log ->
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                    Column(modifier = Modifier.padding(12.dp)) {
                        Text("${log.userName} (${log.userRole.uppercase()})", fontWeight = FontWeight.SemiBold)
                        Text(log.summary, style = MaterialTheme.typography.bodySmall)
                        Text(Formatters.shortDate(log.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        }
    }
}
