package id.sosa.cashier.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Print
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ServiceItem
import id.sosa.cashier.ui.theme.AmberAccent
import id.sosa.cashier.ui.theme.BluePrimaryDark
import id.sosa.cashier.ui.theme.EmeraldAccent
import id.sosa.cashier.ui.theme.RedDanger
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun DashboardScreen(
    orders: List<OrderRecord>,
    services: List<ServiceItem>,
    isTablet: Boolean,
    onNewOrder: () -> Unit,
    onAdvanceStatus: (OrderRecord) -> Unit,
    onPrintOrder: (OrderRecord) -> Unit
) {
    var trendRange by remember { mutableStateOf("7") }
    val totalPaid = orders.sumOf { it.paidAmount }
    val totalTagihan = orders.sumOf { it.totalAmount }
    val paidRatio = if (totalTagihan > 0) (totalPaid * 100) / totalTagihan else 0
    val activeOrders = orders.count { it.status != "selesai" }
    val totalPairs = orders.sumOf { it.items.size }
    val uniqueCustomers = orders.map { "${it.customerName}|${it.customerPhone}" }.toSet().size
    val readyCount = orders.count { it.status == "siap_diambil" }
    val overdueCount = orders.count { Formatters.isOverdue(it) }

    val trendBuckets = remember(orders, trendRange) {
        val dateFmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        val labelFmt = SimpleDateFormat("d/M", Locale.US)
        if (trendRange == "1") {
            val today = dateFmt.format(Date())
            (0..23 step 3).map { h ->
                val sum = orders.filter {
                    it.createdAt.take(10) == today &&
                        (it.createdAt.drop(11).take(2).toIntOrNull() ?: -1) in h..(h + 2)
                }.sumOf { it.totalAmount }
                "${h.toString().padStart(2, '0')}j" to sum
            }
        } else {
            val days = trendRange.toIntOrNull() ?: 7
            val step = if (days >= 30) 3 else 1
            ((days - 1) downTo 0 step step).reversed().map { back ->
                val calDate = Date(System.currentTimeMillis() - back * 86_400_000L)
                val key = dateFmt.format(calDate)
                val sum = orders.filter { it.createdAt.take(10) == key }.sumOf { it.totalAmount }
                labelFmt.format(calDate) to sum
            }
        }
    }

    val topServices = remember(orders) {
        val counts = mutableMapOf<String, Pair<Int, Int>>()
        orders.forEach { order ->
            order.items.forEach { item ->
                val prev = counts[item.serviceName] ?: (0 to 0)
                counts[item.serviceName] = (prev.first + 1) to (prev.second + item.price)
            }
        }
        counts.entries.sortedByDescending { it.value.second }.take(5)
    }

    val categoryTotals = remember(orders, services) {
        val catById = services.associate { it.id to it.category }
        val sums = mutableMapOf<String, Int>()
        orders.forEach { order ->
            order.items.forEach { item ->
                val cat = catById[item.serviceId] ?: "Cleaning"
                sums[cat] = (sums[cat] ?: 0) + item.price
            }
        }
        sums.entries.sortedByDescending { it.value }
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
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "SOSA Spatoo Clean",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = "Ringkasan kas masuk, antrean sepatu, dan jadwal siap ambil.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Button(
                    onClick = onNewOrder,
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = null)
                    Text(" Transaksi")
                }
            }
        }

        item {
            if (isTablet) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    KpiCard("Kas Terkumpul", Formatters.compactIdr(totalPaid), "$paidRatio% dari tagihan", BluePrimaryDark, Modifier.weight(1f))
                    KpiCard("Sepatu Aktif", activeOrders.toString(), "$totalPairs pasang total", EmeraldAccent, Modifier.weight(1f))
                    KpiCard("Pelanggan", uniqueCustomers.toString(), "${orders.size} order", AmberAccent, Modifier.weight(1f))
                    KpiCard(
                        "Siap Diambil",
                        readyCount.toString(),
                        if (overdueCount > 0) "$overdueCount terlambat" else "Sesuai jadwal",
                        if (overdueCount > 0) RedDanger else EmeraldAccent,
                        Modifier.weight(1f)
                    )
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        KpiCard("Kas Terkumpul", Formatters.compactIdr(totalPaid), "$paidRatio% tagihan", BluePrimaryDark, Modifier.weight(1f))
                        KpiCard("Sepatu Aktif", activeOrders.toString(), "$totalPairs pasang", EmeraldAccent, Modifier.weight(1f))
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        KpiCard("Pelanggan", uniqueCustomers.toString(), "${orders.size} order", AmberAccent, Modifier.weight(1f))
                        KpiCard(
                            "Siap Diambil",
                            readyCount.toString(),
                            if (overdueCount > 0) "$overdueCount terlambat" else "Aman",
                            if (overdueCount > 0) RedDanger else EmeraldAccent,
                            Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(10.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Tren Omzet Order", fontWeight = FontWeight.Bold)
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            listOf("1" to "1H", "7" to "7H", "30" to "30H").forEach { (id, lbl) ->
                                FilterChip(selected = trendRange == id, onClick = { trendRange = id }, label = { Text(lbl) })
                            }
                        }
                    }
                    val maxVal = (trendBuckets.maxOfOrNull { it.second } ?: 1).coerceAtLeast(1)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(110.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.Bottom
                    ) {
                        trendBuckets.forEach { (label, amount) ->
                            val ratio = (amount.toFloat() / maxVal).coerceIn(0.08f, 1f)
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.Bottom
                            ) {
                                Box(
                                    modifier = Modifier
                                        .width(if (isTablet) 24.dp else 14.dp)
                                        .height((76 * ratio).dp)
                                        .background(
                                            color = if (amount > 0) BluePrimaryDark else MaterialTheme.colorScheme.outline,
                                            shape = RoundedCornerShape(topStart = 4.dp, topEnd = 4.dp)
                                        )
                                )
                                Spacer(Modifier.height(4.dp))
                                Text(label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                }
            }
        }

        if (categoryTotals.isNotEmpty() || topServices.isNotEmpty()) {
            item {
                val catSum = categoryTotals.sumOf { it.value }.coerceAtLeast(1)
                val maxSrv = (topServices.maxOfOrNull { it.value.second } ?: 1).coerceAtLeast(1)
                val analyticsBlock: @Composable (Modifier) -> Unit = { mod ->
                    Column(modifier = mod, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        if (categoryTotals.isNotEmpty()) {
                            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("Omzet per Kategori", fontWeight = FontWeight.Bold)
                                    categoryTotals.forEach { (cat, value) ->
                                        val ratio = value.toFloat() / catSum
                                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text(cat, style = MaterialTheme.typography.bodySmall)
                                                Text("${Formatters.compactIdr(value)} (${(ratio * 100).toInt()}%)", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                            }
                                            LinearProgressIndicator(progress = { ratio }, modifier = Modifier.fillMaxWidth().height(6.dp))
                                        }
                                    }
                                }
                            }
                        }
                        if (topServices.isNotEmpty()) {
                            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("Layanan Paling Laku", fontWeight = FontWeight.Bold)
                                    topServices.forEach { (name, pair) ->
                                        val ratio = pair.second.toFloat() / maxSrv
                                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                                Text("$name (${pair.first} psg)", style = MaterialTheme.typography.bodySmall)
                                                Text(Formatters.compactIdr(pair.second), style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold)
                                            }
                                            LinearProgressIndicator(progress = { ratio }, modifier = Modifier.fillMaxWidth().height(6.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                analyticsBlock(Modifier.fillMaxWidth())
            }
        }

        item {
            Spacer(Modifier.height(4.dp))
            Text(
                text = "Order Terbaru",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold
            )
        }

        if (orders.isEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
                ) {
                    Column(modifier = Modifier.padding(24.dp)) {
                        Text("Belum ada order masuk", fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "Tekan tombol Transaksi untuk membuat order pertama.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        } else {
            items(orders.take(10), key = { it.id }) { order ->
                val next = Formatters.nextStatus(order.status)
                val firstShoe = order.items.firstOrNull()
                Card(
                    modifier = Modifier.fillMaxWidth(),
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
                            Text(order.customerName, fontWeight = FontWeight.Bold)
                            Text(
                                "${order.invoiceNo} | ${firstShoe?.brand ?: "-"} (${order.items.size} psg)",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                "${Formatters.idr(order.totalAmount)} | ${Formatters.statusLabel(order.status)} | ${Formatters.paymentLabel(order.paymentStatus)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (next != null) {
                                FilledTonalButton(onClick = { onAdvanceStatus(order) }) {
                                    Text(next.second)
                                }
                            }
                            IconButton(onClick = { onPrintOrder(order) }) {
                                Icon(Icons.Outlined.Print, contentDescription = "Cetak nota")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun KpiCard(
    title: String,
    value: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = accent,
                fontWeight = FontWeight.SemiBold
            )
        }
    }
}
