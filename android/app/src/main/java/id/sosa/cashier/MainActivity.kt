package id.sosa.cashier

import android.Manifest
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.ListAlt
import androidx.compose.material.icons.outlined.LocalOffer
import androidx.compose.material.icons.outlined.MoreVert
import androidx.compose.material.icons.outlined.People
import androidx.compose.material.icons.outlined.PointOfSale
import androidx.compose.material.icons.outlined.ReceiptLong
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.sosa.cashier.data.ActivityLogRecord
import id.sosa.cashier.data.ExpenseRecord
import id.sosa.cashier.data.Formatters
import id.sosa.cashier.data.OrderRecord
import id.sosa.cashier.data.ServiceItem
import id.sosa.cashier.data.ShopSettingsRecord
import id.sosa.cashier.data.SupabaseRepository
import id.sosa.cashier.data.UserProfile
import id.sosa.cashier.printer.EscPosPrinter
import id.sosa.cashier.printer.PairedPrinter
import id.sosa.cashier.ui.components.ReceiptDialog
import id.sosa.cashier.ui.screens.CustomersScreen
import id.sosa.cashier.ui.screens.DashboardScreen
import id.sosa.cashier.ui.screens.ExpensesScreen
import id.sosa.cashier.ui.screens.LoginScreen
import id.sosa.cashier.ui.screens.OrdersScreen
import id.sosa.cashier.ui.screens.PosScreen
import id.sosa.cashier.ui.screens.ReportsScreen
import id.sosa.cashier.ui.screens.ServicesScreen
import id.sosa.cashier.ui.screens.SettingsScreen
import id.sosa.cashier.ui.screens.UsersScreen
import id.sosa.cashier.ui.theme.SosaTheme
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

enum class AppTab(val label: String, val icon: ImageVector) {
    Dashboard("Dashboard", Icons.Outlined.Home),
    Pos("Kasir", Icons.Outlined.PointOfSale),
    Orders("Antrean", Icons.Outlined.ListAlt),
    Pickup("Ambil", Icons.Outlined.Inventory2),
    Services("Layanan", Icons.Outlined.LocalOffer),
    Customers("Pelanggan", Icons.Outlined.People),
    Expenses("Pengeluaran", Icons.Outlined.ReceiptLong),
    Reports("Laporan", Icons.Outlined.BarChart),
    Users("User", Icons.Outlined.AdminPanelSettings),
    Settings("Pengaturan", Icons.Outlined.Settings)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val repo = SupabaseRepository(applicationContext)
        setContent {
            SosaCashierRoot(repo = repo)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SosaCashierRoot(repo: SupabaseRepository) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbar = remember { SnackbarHostState() }

    var isDark by remember { mutableStateOf(repo.isDarkTheme) }
    var currentUser by remember { mutableStateOf<UserProfile?>(null) }
    var authBusy by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf<String?>(null) }
    var authInfo by remember { mutableStateOf<String?>(null) }

    var activeTab by remember { mutableStateOf(AppTab.Dashboard) }
    var orders by remember { mutableStateOf<List<OrderRecord>>(emptyList()) }
    var services by remember { mutableStateOf<List<ServiceItem>>(emptyList()) }
    var expenses by remember { mutableStateOf<List<ExpenseRecord>>(emptyList()) }
    var settings by remember { mutableStateOf(ShopSettingsRecord()) }
    var usersList by remember { mutableStateOf<List<UserProfile>>(emptyList()) }
    var activityLogs by remember { mutableStateOf<List<ActivityLogRecord>>(emptyList()) }
    var receiptOrder by remember { mutableStateOf<OrderRecord?>(null) }

    var pairedPrinters by remember { mutableStateOf<List<PairedPrinter>>(emptyList()) }
    var savedPrinterAddress by remember { mutableStateOf(repo.savedPrinterAddress) }
    var savedPrinterName by remember { mutableStateOf(repo.savedPrinterName) }

    val btPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        pairedPrinters = EscPosPrinter.getPairedDevices(context)
    }

    fun requestBluetoothDevices() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            btPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.BLUETOOTH_CONNECT,
                    Manifest.permission.BLUETOOTH_SCAN
                )
            )
        } else {
            pairedPrinters = EscPosPrinter.getPairedDevices(context)
        }
    }

    fun syncAllData() {
        scope.launch {
            coroutineScope {
                val ordersDef = async { repo.fetchOrders() }
                val servicesDef = async { repo.fetchServices() }
                val expensesDef = async { repo.fetchExpenses() }
                val settingsDef = async { repo.fetchSettings() }
                val isOwner = currentUser?.role == "owner"
                val usersDef = if (isOwner) async { repo.fetchAllProfiles() } else null
                val logsDef = if (isOwner) async { repo.fetchActivityLogs() } else null

                ordersDef.await().onSuccess { orders = it }
                servicesDef.await().onSuccess { services = it }
                expensesDef.await().onSuccess { expenses = it }
                settingsDef.await().onSuccess { settings = it }
                usersDef?.await()?.onSuccess { usersList = it }
                logsDef?.await()?.onSuccess { activityLogs = it }
                repo.saveCachedSnapshot(orders, services, settings)
            }
        }
    }

    LaunchedEffect(Unit) {
        if (repo.hasSession()) {
            // Paint cached profile and data immediately on cold start.
            repo.getCachedProfile()?.let { cached ->
                currentUser = cached
                if (cached.role == "teknisi") activeTab = AppTab.Orders
                orders = repo.getCachedOrders()
                services = repo.getCachedServices()
                settings = repo.getCachedSettings()
            }
            repo.fetchMyProfile().onSuccess { profile ->
                currentUser = profile
                repo.saveCachedProfile(profile)
                if (profile.role == "teknisi") activeTab = AppTab.Orders
                syncAllData()
            }.onFailure {
                if (currentUser == null) {
                    repo.clearSession()
                }
            }
        }
    }

    fun showMessage(msg: String) {
        scope.launch { snackbar.showSnackbar(msg) }
    }

    SosaTheme(darkTheme = isDark) {
        if (currentUser == null) {
            LoginScreen(
                isDark = isDark,
                onToggleTheme = {
                    isDark = !isDark
                    repo.isDarkTheme = isDark
                },
                busy = authBusy,
                error = authError,
                info = authInfo,
                onSignIn = { email, password ->
                    scope.launch {
                        authBusy = true
                        authError = null
                        authInfo = null
                        repo.signIn(email, password).onSuccess { profile ->
                            currentUser = profile
                            repo.saveCachedProfile(profile)
                            activeTab = if (profile.role == "teknisi") AppTab.Orders else AppTab.Dashboard
                            syncAllData()
                        }.onFailure { err ->
                            authError = err.message
                        }
                        authBusy = false
                    }
                },
                onSignUp = { name, email, password ->
                    scope.launch {
                        authBusy = true
                        authError = null
                        authInfo = null
                        repo.signUp(name, email, password).onSuccess { msg ->
                            authInfo = msg
                        }.onFailure { err ->
                            authError = err.message
                        }
                        authBusy = false
                    }
                }
            )
        } else {
            val role = currentUser?.role ?: "kasir"
            val allowedTabs = when (role) {
                "owner" -> AppTab.entries
                "kasir" -> listOf(AppTab.Dashboard, AppTab.Pos, AppTab.Orders, AppTab.Pickup, AppTab.Customers, AppTab.Settings)
                else -> listOf(AppTab.Orders, AppTab.Settings)
            }
            val phoneBottomTabs = when (role) {
                "owner" -> listOf(AppTab.Dashboard, AppTab.Pos, AppTab.Orders, AppTab.Pickup, AppTab.Settings)
                "kasir" -> listOf(AppTab.Dashboard, AppTab.Pos, AppTab.Orders, AppTab.Pickup, AppTab.Settings)
                else -> listOf(AppTab.Orders, AppTab.Settings)
            }
            val phoneOverflowTabs = allowedTabs.filter { it !in phoneBottomTabs }
            var overflowOpen by remember { mutableStateOf(false) }

            BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                val isTablet = maxWidth >= 600.dp

                val mainContent: @Composable (Modifier) -> Unit = { mod ->
                    Column(modifier = mod.background(MaterialTheme.colorScheme.background)) {
                        when (activeTab) {
                            AppTab.Dashboard -> DashboardScreen(
                                orders = orders,
                                services = services,
                                isTablet = isTablet,
                                onNewOrder = { activeTab = AppTab.Pos },
                                onAdvanceStatus = { order ->
                                    val next = Formatters.nextStatus(order.status) ?: return@DashboardScreen
                                    scope.launch {
                                        val patch = buildJsonObject {
                                            put("status", next.first)
                                            if (next.first == "selesai") put("completed_at", Formatters.nowIso())
                                        }
                                        repo.updateOrder(order.id, patch).onSuccess {
                                            syncAllData()
                                            showMessage("${order.invoiceNo} -> ${Formatters.statusLabel(next.first)}")
                                        }.onFailure { showMessage(it.message ?: "Gagal update") }
                                    }
                                },
                                onPrintOrder = { receiptOrder = it }
                            )

                            AppTab.Pos -> PosScreen(
                                existingOrders = orders,
                                services = services,
                                isTablet = isTablet,
                                onCreateOrder = { newOrder ->
                                    scope.launch {
                                        repo.createOrder(newOrder).onSuccess {
                                            receiptOrder = newOrder
                                            activeTab = AppTab.Orders
                                            syncAllData()
                                            showMessage("Order ${newOrder.invoiceNo} tersimpan.")
                                        }.onFailure { showMessage(it.message ?: "Gagal menyimpan order.") }
                                    }
                                }
                            )

                            AppTab.Orders, AppTab.Pickup -> OrdersScreen(
                                orders = orders,
                                settings = settings,
                                pickupOnly = activeTab == AppTab.Pickup,
                                canDelete = role == "owner",
                                isTablet = isTablet,
                                onAdvanceStatus = { order ->
                                    val next = Formatters.nextStatus(order.status) ?: return@OrdersScreen
                                    scope.launch {
                                        val patch = buildJsonObject {
                                            put("status", next.first)
                                            if (next.first == "selesai") put("completed_at", Formatters.nowIso())
                                        }
                                        repo.updateOrder(order.id, patch).onSuccess {
                                            syncAllData()
                                            showMessage("${order.invoiceNo} -> ${Formatters.statusLabel(next.first)}")
                                        }.onFailure { showMessage(it.message ?: "Gagal update") }
                                    }
                                },
                                onSettleAndComplete = { order ->
                                    scope.launch {
                                        val patch = buildJsonObject {
                                            put("paid_amount", order.totalAmount)
                                            put("payment_status", "lunas")
                                            put("status", "selesai")
                                            put("completed_at", Formatters.nowIso())
                                        }
                                        repo.updateOrder(order.id, patch).onSuccess {
                                            syncAllData()
                                            showMessage("${order.invoiceNo} lunas & diserahkan.")
                                        }.onFailure { showMessage(it.message ?: "Gagal update") }
                                    }
                                },
                                onRecordPayment = { order, addAmount, method ->
                                    scope.launch {
                                        val nextPaid = (order.paidAmount + addAmount).coerceAtMost(order.totalAmount)
                                        val nextStatus = when {
                                            nextPaid >= order.totalAmount -> "lunas"
                                            nextPaid > 0 -> "dp"
                                            else -> "belum_bayar"
                                        }
                                        val patch = buildJsonObject {
                                            put("paid_amount", nextPaid)
                                            put("payment_status", nextStatus)
                                            put("payment_method", method)
                                        }
                                        repo.updateOrder(order.id, patch).onSuccess {
                                            syncAllData()
                                            showMessage("Pembayaran ${order.invoiceNo} dicatat.")
                                        }.onFailure { showMessage(it.message ?: "Gagal catat pembayaran") }
                                    }
                                },
                                onPrintOrder = { receiptOrder = it },
                                onDeleteOrder = { order ->
                                    scope.launch {
                                        repo.deleteOrder(order.id).onSuccess {
                                            syncAllData()
                                            showMessage("Order ${order.invoiceNo} dihapus.")
                                        }.onFailure { showMessage(it.message ?: "Gagal hapus") }
                                    }
                                }
                            )

                            AppTab.Services -> ServicesScreen(
                                services = services,
                                canManage = role == "owner",
                                onSaveService = { srv ->
                                    scope.launch {
                                        repo.upsertService(srv).onSuccess {
                                            syncAllData()
                                            showMessage("Layanan ${srv.name} disimpan.")
                                        }.onFailure { showMessage(it.message ?: "Gagal simpan") }
                                    }
                                },
                                onDeleteService = { srv ->
                                    scope.launch {
                                        repo.deleteService(srv.id).onSuccess {
                                            syncAllData()
                                            showMessage("Layanan dihapus.")
                                        }.onFailure { showMessage(it.message ?: "Gagal hapus") }
                                    }
                                }
                            )

                            AppTab.Customers -> CustomersScreen(
                                orders = orders,
                                canDelete = role == "owner",
                                onUpdateCustomer = { ids, name, phone ->
                                    scope.launch {
                                        repo.updateCustomerOrders(ids, name, phone).onSuccess {
                                            syncAllData()
                                            showMessage("Data pelanggan diperbarui.")
                                        }.onFailure { showMessage(it.message ?: "Gagal update pelanggan") }
                                    }
                                },
                                onDeleteCustomer = { ids ->
                                    scope.launch {
                                        repo.deleteCustomerOrders(ids).onSuccess {
                                            syncAllData()
                                            showMessage("Pelanggan & riwayat order dihapus.")
                                        }.onFailure { showMessage(it.message ?: "Gagal hapus pelanggan") }
                                    }
                                }
                            )

                            AppTab.Reports -> ReportsScreen(
                                orders = orders,
                                expenses = expenses
                            )

                            AppTab.Users -> UsersScreen(
                                currentUser = currentUser!!,
                                users = usersList,
                                logs = activityLogs,
                                onUpdateUser = { target, nextRole, nextActive ->
                                    scope.launch {
                                        repo.updateProfile(target.id, nextRole, nextActive).onSuccess {
                                            syncAllData()
                                            showMessage("User ${target.fullName} diperbarui.")
                                        }.onFailure { showMessage(it.message ?: "Gagal update user") }
                                    }
                                }
                            )

                            AppTab.Expenses -> ExpensesScreen(
                                expenses = expenses,
                                onAddExpense = { exp ->
                                    scope.launch {
                                        repo.addExpense(exp).onSuccess {
                                            syncAllData()
                                            showMessage("Pengeluaran dicatat.")
                                        }.onFailure { showMessage(it.message ?: "Gagal simpan") }
                                    }
                                },
                                onDeleteExpense = { exp ->
                                    scope.launch {
                                        repo.deleteExpense(exp.id).onSuccess {
                                            syncAllData()
                                            showMessage("Pengeluaran dihapus.")
                                        }.onFailure { showMessage(it.message ?: "Gagal hapus") }
                                    }
                                }
                            )

                            AppTab.Settings -> SettingsScreen(
                                settings = settings,
                                savedPrinterName = savedPrinterName,
                                savedPrinterAddress = savedPrinterAddress,
                                pairedPrinters = pairedPrinters,
                                onRefreshPrinters = ::requestBluetoothDevices,
                                onSelectPrinter = { dev ->
                                    savedPrinterName = dev.name
                                    savedPrinterAddress = dev.address
                                    repo.savedPrinterName = dev.name
                                    repo.savedPrinterAddress = dev.address
                                    showMessage("Printer dipilih: ${dev.name}")
                                },
                                onTestPrint = {
                                    scope.launch {
                                        val bytes = EscPosPrinter.buildTestPrint(context, settings)
                                        EscPosPrinter.sendBytes(context, savedPrinterAddress, bytes)
                                            .onSuccess { showMessage("Tes cetak berhasil.") }
                                            .onFailure { showMessage(it.message ?: "Gagal cetak.") }
                                    }
                                },
                                onSaveSettings = { next ->
                                    scope.launch {
                                        repo.saveSettings(next).onSuccess {
                                            settings = next
                                            showMessage("Pengaturan disimpan.")
                                        }.onFailure { showMessage(it.message ?: "Gagal simpan") }
                                    }
                                },
                                onSignOut = {
                                    scope.launch {
                                        repo.signOut()
                                        currentUser = null
                                        orders = emptyList()
                                    }
                                }
                            )
                        }
                    }
                }

                Scaffold(
                    snackbarHost = { SnackbarHost(snackbar) },
                    topBar = {
                        TopAppBar(
                            colors = TopAppBarDefaults.topAppBarColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            ),
                            title = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    if (!isTablet) {
                                        Image(
                                            painter = painterResource(id = R.drawable.sosa_logo),
                                            contentDescription = "SOSA",
                                            modifier = Modifier.height(34.dp),
                                            contentScale = ContentScale.Fit
                                        )
                                    }
                                    Column {
                                        Text(activeTab.label, fontWeight = FontWeight.Bold)
                                        Text(
                                            "${currentUser?.fullName ?: ""} (${role.uppercase()})",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                }
                            },
                            actions = {
                                IconButton(onClick = ::syncAllData) {
                                    Icon(Icons.Outlined.Refresh, contentDescription = "Refresh data")
                                }
                                IconButton(onClick = {
                                    isDark = !isDark
                                    repo.isDarkTheme = isDark
                                }) {
                                    Icon(
                                        if (isDark) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
                                        contentDescription = "Ganti tema"
                                    )
                                }
                                if (!isTablet && phoneOverflowTabs.isNotEmpty()) {
                                    IconButton(onClick = { overflowOpen = true }) {
                                        Icon(Icons.Outlined.MoreVert, contentDescription = "Menu lainnya")
                                    }
                                    DropdownMenu(
                                        expanded = overflowOpen,
                                        onDismissRequest = { overflowOpen = false }
                                    ) {
                                        phoneOverflowTabs.forEach { tab ->
                                            DropdownMenuItem(
                                                text = { Text(tab.label) },
                                                leadingIcon = { Icon(tab.icon, contentDescription = null) },
                                                onClick = {
                                                    activeTab = tab
                                                    overflowOpen = false
                                                }
                                            )
                                        }
                                    }
                                }
                            }
                        )
                    },
                    bottomBar = {
                        if (!isTablet) {
                            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                                phoneBottomTabs.forEach { tab ->
                                    NavigationBarItem(
                                        selected = activeTab == tab,
                                        onClick = { activeTab = tab },
                                        icon = { Icon(tab.icon, contentDescription = tab.label) },
                                        label = { Text(tab.label, maxLines = 1) }
                                    )
                                }
                            }
                        }
                    }
                ) { innerPadding ->
                    if (isTablet) {
                        Row(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(innerPadding)
                        ) {
                            Column(
                                modifier = Modifier
                                    .width(230.dp)
                                    .fillMaxHeight()
                                    .background(MaterialTheme.colorScheme.surface)
                                    .verticalScroll(rememberScrollState())
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.sosa_logo),
                                    contentDescription = "Logo SOSA",
                                    modifier = Modifier
                                        .height(60.dp)
                                        .padding(horizontal = 8.dp, vertical = 6.dp),
                                    contentScale = ContentScale.Fit
                                )
                                HorizontalDivider(modifier = Modifier.padding(vertical = 6.dp))
                                allowedTabs.forEach { tab ->
                                    NavigationDrawerItem(
                                        label = { Text(tab.label) },
                                        selected = activeTab == tab,
                                        onClick = { activeTab = tab },
                                        icon = { Icon(tab.icon, contentDescription = null) }
                                    )
                                }
                            }
                            mainContent(Modifier.weight(1f).fillMaxHeight())
                        }
                    } else {
                        mainContent(Modifier.fillMaxSize().padding(innerPadding))
                    }
                }
            }

            receiptOrder?.let { order ->
                ReceiptDialog(
                    order = order,
                    settings = settings,
                    printerName = savedPrinterName,
                    onDismiss = { receiptOrder = null },
                    onPrintReceipt = { width, isLabel ->
                        if (savedPrinterAddress.isBlank()) {
                            showMessage("Pilih printer Bluetooth dulu di menu Pengaturan.")
                            receiptOrder = null
                            activeTab = AppTab.Settings
                            return@ReceiptDialog
                        }
                        scope.launch {
                            val bytes = if (isLabel) {
                                EscPosPrinter.buildLabels(context, order, settings, width)
                            } else {
                                EscPosPrinter.buildReceipt(context, order, settings, width)
                            }
                            EscPosPrinter.sendBytes(context, savedPrinterAddress, bytes)
                                .onSuccess { showMessage("Berhasil mencetak ke $savedPrinterName.") }
                                .onFailure { showMessage(it.message ?: "Gagal cetak.") }
                        }
                    }
                )
            }
        }
    }
}
