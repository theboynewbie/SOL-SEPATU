package id.sosa.cashier.ui.screens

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Bluetooth
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Print
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.sosa.cashier.data.ExpenseRecord
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.ServiceItem
import id.sosa.cashier.data.ShopSettingsRecord
import id.sosa.cashier.printer.PairedPrinter
import id.sosa.cashier.ui.theme.EmeraldAccent
import id.sosa.cashier.ui.theme.RedDanger

@Composable
fun ServicesScreen(
    services: List<ServiceItem>,
    canManage: Boolean,
    onSaveService: (ServiceItem) -> Unit,
    onDeleteService: (ServiceItem) -> Unit
) {
    var editing by remember { mutableStateOf<ServiceItem?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Layanan & Harga", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                if (canManage) {
                    Button(onClick = {
                        editing = ServiceItem(
                            id = "srv-${System.currentTimeMillis()}",
                            name = "",
                            category = "Cleaning",
                            price = 0,
                            durationHours = 48
                        )
                    }) {
                        Icon(Icons.Outlined.Add, contentDescription = null)
                        Text(" Tambah")
                    }
                }
            }
        }

        items(services, key = { it.id }) { srv ->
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
                        Text(srv.name, fontWeight = FontWeight.Bold)
                        Text(
                            "${srv.category} | ${Formatters.idr(srv.price)} | ${if (srv.durationHours > 0) "${srv.durationHours} jam" else "Add-on"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (srv.description.isNotBlank()) {
                            Text(srv.description, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    if (canManage) {
                        Row {
                            IconButton(onClick = { editing = srv }) {
                                Icon(Icons.Outlined.Edit, contentDescription = "Edit layanan")
                            }
                            IconButton(onClick = { onDeleteService(srv) }) {
                                Icon(Icons.Outlined.Delete, contentDescription = "Hapus layanan", tint = RedDanger)
                            }
                        }
                    }
                }
            }
        }
    }

    editing?.let { item ->
        var name by remember(item.id) { mutableStateOf(item.name) }
        var category by remember(item.id) { mutableStateOf(item.category) }
        var priceStr by remember(item.id) { mutableStateOf(if (item.price > 0) item.price.toString() else "") }
        var durStr by remember(item.id) { mutableStateOf(item.durationHours.toString()) }
        var desc by remember(item.id) { mutableStateOf(item.description) }
        var active by remember(item.id) { mutableStateOf(item.active) }

        AlertDialog(
            onDismissRequest = { editing = null },
            title = { Text(if (item.name.isBlank()) "Tambah Layanan" else "Edit Layanan") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Nama Layanan") }, singleLine = true)
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf("Cleaning", "Treatment", "Restorasi", "Add-on").forEach { cat ->
                            FilterChip(selected = category == cat, onClick = { category = cat }, label = { Text(cat) })
                        }
                    }
                    OutlinedTextField(
                        value = priceStr,
                        onValueChange = { priceStr = it },
                        label = { Text("Harga (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = durStr,
                        onValueChange = { durStr = it },
                        label = { Text("Estimasi (Jam)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true
                    )
                    OutlinedTextField(value = desc, onValueChange = { desc = it }, label = { Text("Deskripsi") })
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = active, onCheckedChange = { active = it })
                        Text("Aktif di kasir")
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    val p = priceStr.toIntOrNull() ?: 0
                    if (name.isNotBlank() && p >= 0) {
                        onSaveService(
                            item.copy(
                                name = name.trim(),
                                category = category,
                                price = p,
                                durationHours = (durStr.toIntOrNull() ?: 0).coerceAtLeast(0),
                                description = desc.trim(),
                                active = active
                            )
                        )
                        editing = null
                    }
                }) { Text("Simpan") }
            },
            dismissButton = { TextButton(onClick = { editing = null }) { Text("Batal") } }
        )
    }
}

@Composable
fun ExpensesScreen(
    expenses: List<ExpenseRecord>,
    onAddExpense: (ExpenseRecord) -> Unit,
    onDeleteExpense: (ExpenseRecord) -> Unit
) {
    var category by remember { mutableStateOf("Chemical & Sabun") }
    var description by remember { mutableStateOf("") }
    var amountStr by remember { mutableStateOf("") }
    val total = expenses.sumOf { it.amount }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("Pengeluaran", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text(Formatters.idr(total), color = RedDanger, fontWeight = FontWeight.Bold)
            }
        }
        item {
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("Chemical & Sabun", "Perlengkapan", "Operasional").forEach { cat ->
                            FilterChip(selected = category == cat, onClick = { category = cat }, label = { Text(cat) })
                        }
                    }
                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it },
                        label = { Text("Keterangan") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = amountStr,
                        onValueChange = { amountStr = it },
                        label = { Text("Nominal (Rp)") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            val amt = amountStr.toIntOrNull() ?: 0
                            if (description.isNotBlank() && amt > 0) {
                                onAddExpense(
                                    ExpenseRecord(
                                        id = "exp-${System.currentTimeMillis()}",
                                        date = Formatters.nowIso(),
                                        category = category,
                                        description = description.trim(),
                                        amount = amt
                                    )
                                )
                                description = ""
                                amountStr = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Catat Pengeluaran") }
                }
            }
        }

        items(expenses, key = { it.id }) { exp ->
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(exp.description, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${exp.category} | ${Formatters.shortDate(exp.date)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(Formatters.idr(exp.amount), color = RedDanger, fontWeight = FontWeight.Bold)
                    IconButton(onClick = { onDeleteExpense(exp) }) {
                        Icon(Icons.Outlined.Delete, contentDescription = "Hapus", tint = RedDanger)
                    }
                }
            }
        }
    }
}

@Composable
fun SettingsScreen(
    settings: ShopSettingsRecord,
    savedPrinterName: String,
    savedPrinterAddress: String,
    pairedPrinters: List<PairedPrinter>,
    onRefreshPrinters: () -> Unit,
    onSelectPrinter: (PairedPrinter) -> Unit,
    onTestPrint: () -> Unit,
    onSaveSettings: (ShopSettingsRecord) -> Unit,
    onSignOut: () -> Unit
) {
    var shopName by remember(settings) { mutableStateOf(settings.shopName) }
    var tagline by remember(settings) { mutableStateOf(settings.tagline) }
    var address by remember(settings) { mutableStateOf(settings.address) }
    var whatsapp by remember(settings) { mutableStateOf(settings.whatsapp) }
    var footer by remember(settings) { mutableStateOf(settings.receiptFooter) }
    var waReceipt by remember(settings) { mutableStateOf(settings.waTemplateReceipt) }
    var waReady by remember(settings) { mutableStateOf(settings.waTemplateReady) }
    var paperWidth by remember(settings) { mutableStateOf(settings.printerWidth) }
    var autoCut by remember(settings) { mutableStateOf(settings.printerAutoCut) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Pengaturan & Printer Thermal", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)

        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Printer Bluetooth Thermal (SPP)", fontWeight = FontWeight.Bold)
                Text(
                    text = if (savedPrinterAddress.isNotBlank()) "Printer aktif: $savedPrinterName ($savedPrinterAddress)"
                    else "Belum ada printer dipilih. Pairing printer di Pengaturan Bluetooth Android lalu klik Muat Daftar.",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (savedPrinterAddress.isNotBlank()) EmeraldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("58mm", "80mm").forEach { w ->
                        FilterChip(selected = paperWidth == w, onClick = { paperWidth = w }, label = { Text("Kertas $w") })
                    }
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(checked = autoCut, onCheckedChange = { autoCut = it })
                    Text("Auto-cut kertas setelah cetak")
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = onRefreshPrinters) {
                        Icon(Icons.Outlined.Bluetooth, contentDescription = null)
                        Text(" Muat Printer")
                    }
                    Button(onClick = onTestPrint, enabled = savedPrinterAddress.isNotBlank()) {
                        Icon(Icons.Outlined.Print, contentDescription = null)
                        Text(" Tes Cetak")
                    }
                }

                pairedPrinters.forEach { device ->
                    val selected = device.address == savedPrinterAddress
                    OutlinedButton(
                        onClick = { onSelectPrinter(device) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("${if (selected) "[Aktif] " else ""}${device.name} (${device.address})")
                    }
                }
            }
        }

        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Profil Toko & Struk", fontWeight = FontWeight.Bold)
                OutlinedTextField(value = shopName, onValueChange = { shopName = it }, label = { Text("Nama Toko") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = tagline, onValueChange = { tagline = it }, label = { Text("Subjudul Nota") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = address, onValueChange = { address = it }, label = { Text("Alamat") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = whatsapp, onValueChange = { whatsapp = it }, label = { Text("WhatsApp Toko") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = footer, onValueChange = { footer = it }, label = { Text("Catatan Kaki Struk") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = waReceipt, onValueChange = { waReceipt = it }, label = { Text("Template WA Nota Masuk") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = waReady, onValueChange = { waReady = it }, label = { Text("Template WA Siap Diambil") }, modifier = Modifier.fillMaxWidth())
                Text(
                    "Variabel: {nama}, {nota}, {toko}, {sepatu}, {total}, {sisa}, {estimasi}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Button(
                    onClick = {
                        onSaveSettings(
                            settings.copy(
                                shopName = shopName.trim(),
                                tagline = tagline.trim(),
                                address = address.trim(),
                                whatsapp = whatsapp.trim(),
                                receiptFooter = footer.trim(),
                                waTemplateReceipt = waReceipt.trim(),
                                waTemplateReady = waReady.trim(),
                                printerWidth = paperWidth,
                                printerAutoCut = autoCut
                            )
                        )
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Simpan Pengaturan") }
            }
        }

        OutlinedButton(
            onClick = onSignOut,
            modifier = Modifier.fillMaxWidth()
        ) { Text("Keluar dari Akun", color = RedDanger) }

        Spacer(Modifier.height(16.dp))
    }
}
