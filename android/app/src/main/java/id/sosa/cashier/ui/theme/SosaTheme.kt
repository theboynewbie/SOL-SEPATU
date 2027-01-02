package id.sosa.cashier.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val BluePrimaryLight = Color(0xFF2563EB)
val BluePrimaryDark = Color(0xFF60A5FA)
val EmeraldAccent = Color(0xFF10B981)
val AmberAccent = Color(0xFFF59E0B)
val RedDanger = Color(0xFFEF4444)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF2563EB),
    onPrimary = Color.White,
    primaryContainer = Color(0xFF10233F),
    onPrimaryContainer = Color(0xFF60A5FA),
    background = Color(0xFF0B0C10),
    onBackground = Color(0xFFF3F4F6),
    surface = Color(0xFF111419),
    onSurface = Color(0xFFF3F4F6),
    surfaceVariant = Color(0xFF171B22),
    onSurfaceVariant = Color(0xFF9CA3AF),
    outline = Color(0xFF232833),
    error = Color(0xFFEF4444),
    onError = Color.White
)

private val LightColors = lightColorScheme(
    primary = Color(0xFF2563EB),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFEFF6FF),
    onPrimaryContainer = Color(0xFF1D4ED8),
    background = Color(0xFFF0F2F6),
    onBackground = Color(0xFF1F2937),
    surface = Color(0xFFFCFCFD),
    onSurface = Color(0xFF1F2937),
    surfaceVariant = Color(0xFFFFFFFF),
    onSurfaceVariant = Color(0xFF4B5563),
    outline = Color(0xFFD8DEE8),
    error = Color(0xFFDC2626),
    onError = Color.White
)

@Composable
fun SosaTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content
    )
}
