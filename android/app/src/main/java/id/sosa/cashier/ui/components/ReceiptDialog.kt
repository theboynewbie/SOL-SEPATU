package id.sosa.cashier.ui.components

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.sosa.cashier.R
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ShopSettingsRecord
import java.net.URLEncoder

@Composable
fun ReceiptDialog(
    order: OrderRecord,
    settings: ShopSettingsRecord,
    printerName: String,
    onDismiss: () -> Unit,
    onPrintReceipt: (paperWidth: String, isLabel: Boolean) -> Unit
) {
    val context = LocalContext.current
    var isLabel by remember { mutableStateOf(false) }
    var paperWidth by remember { mutableStateOf(settings.printerWidth) }
    val remaining = (order.totalAmount - order.paidAmount).coerceAtLeast(0)
    val bwFilter = remember {
        ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0f) })
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Nota Thermal & Kirim WA") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(selected = !isLabel, onClick = { isLabel = false }, label = { Text("Nota") })
                    FilterChip(selected = isLabel, onClick = { isLabel = true }, label = { Text("Label (${order.items.size})") })
                    FilterChip(selected = paperWidth == "58mm", onClick = { paperWidth = "58mm" }, label = { Text("58mm") })
                    FilterChip(selected = paperWidth == "80mm", onClick = { paperWidth = "80mm" }, label = { Text("80mm") })
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color.White, RoundedCornerShape(8.dp))
                        .padding(14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.sosa_logo),
                        contentDescription = "Logo SOSA",
                        colorFilter = bwFilter,
                        modifier = Modifier.height(48.dp),
                        contentScale = ContentScale.Fit
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(settings.tagline, fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color.DarkGray)
                    Text(settings.address, fontSize = 10.sp, fontFamily = FontFamily.Monospace, color = Color.DarkGray)
                    HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp), color = Color.Gray)

                    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                        ReceiptRow("Nota", order.invoiceNo)
                        ReceiptRow("Pelanggan", order.customerName)
                        ReceiptRow("Estimasi", Formatters.shortDate(order.dueDate))
                        HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp), color = Color.Gray)
                        order.items.forEach { item ->
                            ReceiptRow("${item.brand} (${item.size})", Formatters.idr(item.price), bold = true)
                            Text(
                                "${item.serviceName}, ${item.material}, ${item.color}",
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Color.DarkGray
                            )
                        }
                        if (!isLabel) {
                            HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp), color = Color.Gray)
                            ReceiptRow("TOTAL", Formatters.idr(order.totalAmount), bold = true)
                            ReceiptRow("Dibayar", Formatters.idr(order.paidAmount))
                            ReceiptRow("Sisa", Formatters.idr(remaining), bold = true)
                            ReceiptRow("Status", Formatters.paymentLabel(order.paymentStatus))
                        }
                    }
                }

                if (printerName.isNotBlank()) {
                    Text("Printer: $printerName", fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(onClick = { onPrintReceipt(paperWidth, isLabel) }) {
                Text("Cetak Bluetooth")
            }
        },
        dismissButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (order.customerPhone.isNotBlank()) {
                    OutlinedButton(onClick = {
                        val tpl = if (order.status == "siap_diambil") settings.waTemplateReady else settings.waTemplateReceipt
                        val msg = Formatters.buildWaMessage(tpl, order, settings.shopName)
                        val url = "https://wa.me/${Formatters.normalizeWaPhone(order.customerPhone)}?text=${URLEncoder.encode(msg, "UTF-8")}"
                        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    }) { Text("WA") }
                }
                TextButton(onClick = onDismiss) { Text("Tutup") }
            }
        }
    )
}

@Composable
private fun ReceiptRow(left: String, right: String, bold: Boolean = false) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(
            left,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
            color = Color.Black
        )
        Text(
            right,
            fontSize = 11.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
            color = Color.Black
        )
    }
}
