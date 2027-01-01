package kr.signpost.ilog.designsystem

import android.graphics.Bitmap
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.graphics.scale
import coil3.SingletonImageLoader
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import coil3.request.SuccessResult
import coil3.request.allowHardware
import coil3.request.transformations
import coil3.size.Size
import coil3.toBitmap
import coil3.transform.Transformation
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 서버의 그림. 받는 동안에는 어두운 면이 남아 자리가 흔들리지 않고, 실패하면 필름 그림을 놓는다. */
@Composable
fun RemoteImage(url: String?, modifier: Modifier = Modifier, scale: ContentScale = ContentScale.Crop) {
    var hasFailed by remember(url) { mutableStateOf(false) }
    Box(modifier.background(Theme.overlay), Alignment.Center) {
        if (hasFailed) GlyphIcon(Glyph.Film, size = 24.dp, tint = Theme.muted)
        AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = scale, onError = { hasFailed = url != null })
    }
}

/** 그림이 없으면 이름의 첫 글자를 보여 준다. */
@Composable
fun Avatar(url: String?, name: String, size: Dp, modifier: Modifier = Modifier) {
    Box(
        modifier.size(size).clip(CircleShape).background(Brush.linearGradient(listOf(Theme.brandBright, Color(0xFF7A0A10)))).clearAndSetSemantics {},
        Alignment.Center,
    ) {
        if (url == null) {
            if (name.isEmpty()) {
                GlyphIcon(Glyph.Person, size = size * 0.5f, tint = Color.White, filled = true)
            } else {
                Text(name.take(1).uppercase(), style = Type.headline.bold.copy(fontSize = (size.value * 0.42f).sp), color = Color.White)
            }
        } else {
            AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        }
    }
}

/** 작품 그림의 색이 화면 위쪽에 은은하게 번진다. 글자가 읽히도록 어둡게 누른다. */
@Composable
fun Modifier.ambient(url: String?): Modifier {
    val context = LocalContext.current
    val found by produceState(Theme.background, url) {
        if (url == null) return@produceState
        val request = ImageRequest.Builder(context).data(url).size(64).allowHardware(false).build()
        val image = (SingletonImageLoader.get(context).execute(request) as? SuccessResult)?.image ?: return@produceState
        value = withContext(Dispatchers.Default) { vivid(image.toBitmap().scale(1, 1)[0, 0]) }
    }
    val color by animateColorAsState(found, tween(600), label = "ambient")
    return background(Theme.background).drawBehind {
        drawRect(Brush.verticalGradient(0f to color, 0.7f to Theme.background))
    }
}

private operator fun Bitmap.get(x: Int, y: Int) = getPixel(x, y)

/** 평균색은 탁하므로 채도를 올리고, 가장 밝은 채널을 0.34 로 맞춘다. */
private fun vivid(pixel: Int): Color {
    val parts = Color(pixel).run { listOf(red, green, blue) }
    val mean = parts.average().toFloat()
    val strong = parts.map { maxOf(0f, mean + (it - mean) * 1.8f) }
    val scale = 0.34f / maxOf(strong.max(), 0.34f)
    return Color(strong[0] * scale, strong[1] * scale, strong[2] * scale)
}

/** 작품의 장면이 화면 끝까지 번져 보이게 하는 바탕. 작은 그림을 한 번만 흐려 두고 늘려 쓰므로 넘기는 동안 GPU 가 쉰다. */
@Composable
fun Backdrop(url: String?, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val request = ImageRequest.Builder(context).data(url).size(Size(96, 96)).allowHardware(false).transformations(Softened).build()
    AsyncImage(request, null, modifier.background(Color.Black), contentScale = ContentScale.Crop, alpha = 0.7f, filterQuality = FilterQuality.High)
}

/** 상자 흐림을 세 번 겹치면 가우스 흐림과 거의 같다. */
private object Softened : Transformation() {
    override val cacheKey = "softened-1"
    private const val RADIUS = 5
    private const val PASSES = 3

    override suspend fun transform(input: Bitmap, size: Size): Bitmap = withContext(Dispatchers.Default) {
        val (w, h) = input.width to input.height
        var pixels = IntArray(w * h).also { input.getPixels(it, 0, w, 0, 0, w, h) }
        repeat(PASSES) { pixels = blurRows(blurRows(pixels, w, h), h, w) }
        Bitmap.createBitmap(pixels, w, h, Bitmap.Config.ARGB_8888)
    }

    /** 가로로 흐리면서 가로세로를 바꾼다. 두 번 부르면 제자리로 돌아온다. */
    private fun blurRows(source: IntArray, w: Int, h: Int): IntArray {
        val result = IntArray(source.size)
        for (y in 0 until h) for (x in 0 until w) {
            var (r, g, b) = Triple(0, 0, 0)
            for (step in -RADIUS..RADIUS) {
                val pixel = source[y * w + (x + step).coerceIn(0, w - 1)]
                r += pixel shr 16 and 0xFF
                g += pixel shr 8 and 0xFF
                b += pixel and 0xFF
            }
            val n = RADIUS * 2 + 1
            result[x * h + y] = 0xFF shl 24 or (r / n shl 16) or (g / n shl 8) or (b / n)
        }
        return result
    }
}
