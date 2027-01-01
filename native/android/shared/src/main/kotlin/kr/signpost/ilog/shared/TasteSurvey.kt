package kr.signpost.ilog.shared

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import kotlin.math.abs
import kr.signpost.ilog.core.model.Genre
import kr.signpost.ilog.core.model.WorkType
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphButton
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.LimitedFontScale
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.R
import kr.signpost.ilog.designsystem.Spinner
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.heavy
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold

private enum class Step { Genres, Formats, Building }

/** 추천을 처음 열 때 한 번 묻는 취향. 건너뛰어도 된다. 설정에서 다시 고를 때는 [onDone] 으로 돌아간다. */
@Composable
fun TasteSurvey(onDone: (() -> Unit)? = null, model: TasteViewModel = hiltViewModel()) {
    var step by remember { mutableStateOf(Step.Genres) }
    var profile by remember { mutableStateOf(model.initial) }
    BackHandler(step == Step.Formats || (step == Step.Genres && onDone != null)) { if (step == Step.Formats) step = Step.Genres else onDone?.invoke() }
    Column(Modifier.fillMaxSize().background(Theme.background).statusBarsPadding()) {
        if (step != Step.Building) Header(step, { step = Step.Genres }) {
            model.skip()
            onDone?.invoke()
        }
        AnimatedContent(step, Modifier.weight(1f), label = "step") { shown ->
            when (shown) {
                Step.Genres -> Genres(profile.genres) { profile = profile.copy(genres = profile.genres.toggle(it)) }
                Step.Formats -> Formats(profile.formats) { profile = profile.copy(formats = profile.formats.toggle(it)) }
                Step.Building -> Building(profile.genres.sorted())
            }
        }
        if (step != Step.Building) {
            val label = when {
                step == Step.Formats -> "내 추천 만들기"
                profile.genres.isEmpty() -> "하나 이상 골라 주세요"
                else -> "${profile.genres.size}개 골랐어요, 다음"
            }
            PrimaryButton(
                label,
                {
                    if (step == Step.Genres) {
                        step = Step.Formats
                    } else {
                        step = Step.Building
                        model.finish(profile) { onDone?.invoke() }
                    }
                },
                Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 22.dp, vertical = 14.dp),
                enabled = step == Step.Formats || profile.genres.isNotEmpty(),
            )
        }
    }
}

private fun <T> Set<T>.toggle(value: T) = if (value in this) this - value else this + value

@Composable
private fun Header(step: Step, onBack: () -> Unit, onSkip: () -> Unit) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(bottom = 18.dp), Arrangement.spacedBy(12.dp), Alignment.CenterHorizontally) {
        Box(Modifier.fillMaxWidth().heightIn(min = 48.dp), Alignment.Center) {
            if (step == Step.Formats) GlyphButton(Glyph.ChevronLeft, "이전", onBack, Modifier.align(Alignment.CenterStart))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(Step.Genres, Step.Formats).forEach { Box(Modifier.size(34.dp, 4.dp).background(if (it <= step) Theme.brandBright else Theme.veil(0.2f), CircleShape)) }
            }
            Text("건너뛰기", Modifier.align(Alignment.CenterEnd).pressable(onClick = onSkip).padding(vertical = 14.dp, horizontal = 4.dp), style = Type.subheadline.semibold, color = Theme.secondary)
        }
        Text(if (step == Step.Genres) "어떤 장르를 좋아하세요?" else "어떤 작품을 즐겨 보세요?", Modifier.semantics { heading() }, style = Type.title, textAlign = TextAlign.Center)
        Text(if (step == Step.Genres) "고른 장르의 작품을 먼저 보여 드려요." else "여러 개를 골라도 돼요.", style = Type.subheadline, color = Theme.secondary, textAlign = TextAlign.Center)
    }
}

private val Genre.picture
    get() = when (this) {
        Genre.Action -> R.drawable.genre_action
        Genre.Fantasy -> R.drawable.genre_fantasy
        Genre.Sf -> R.drawable.genre_sf
        Genre.Thriller -> R.drawable.genre_thriller
        Genre.Horror -> R.drawable.genre_horror
        Genre.Romance -> R.drawable.genre_romance
        Genre.Drama -> R.drawable.genre_drama
        Genre.Adventure -> R.drawable.genre_adventure
        Genre.Mystery -> R.drawable.genre_mystery
        Genre.Healing -> R.drawable.genre_healing
        Genre.Music -> R.drawable.genre_music
        Genre.Experimental -> R.drawable.genre_experimental
    }

@Composable
private fun Genres(selection: Set<Genre>, onToggle: (Genre) -> Unit) {
    LazyVerticalGrid(
        GridCells.Adaptive(104.dp),
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        items(Genre.entries) { genre -> GenreTile(genre, genre in selection) { onToggle(genre) } }
    }
}

private val tileShade = Theme.fade(0f to Color.Black.copy(alpha = 0.1f), 1f to Color.Black.copy(alpha = 0.8f))

@Composable
private fun GenreTile(genre: Genre, isSelected: Boolean, onTap: () -> Unit) {
    val shape = RoundedCornerShape(18.dp)
    val lit by animateFloatAsState(if (isSelected) 1f else 0f, label = "lit")
    Box(
        Modifier.semantics(mergeDescendants = true) { selected = isSelected }.pressable(role = Role.Checkbox, onClick = onTap).aspectRatio(0.78f).clip(shape)
            .border(if (isSelected) 3.dp else 1.dp, if (isSelected) Theme.brandBright else Theme.veil(0.1f), shape),
    ) {
        Image(
            painterResource(genre.picture),
            null,
            Modifier.fillMaxSize().graphicsLayer {
                scaleX = 1f + 0.08f * lit
                scaleY = scaleX
            },
            contentScale = ContentScale.Crop,
            colorFilter = ColorFilter.colorMatrix(ColorMatrix().apply { setToSaturation(0.55f + 0.45f * lit) }),
        )
        Box(Modifier.fillMaxSize().background(tileShade))
        val corner = Modifier.align(Alignment.BottomStart).padding(12.dp)
        LimitedFontScale { Text(genre.label, corner, style = Type.headline.heavy, color = Color.White, maxLines = 1) }
        if (isSelected) {
            Box(Modifier.align(Alignment.TopEnd).padding(9.dp).size(26.dp).background(Theme.brand, CircleShape), Alignment.Center) { GlyphIcon(Glyph.Check, size = 15.dp, tint = Color.White) }
        }
    }
}

private val formats = listOf(
    Triple(WorkType.Film, Glyph.Film, "한 편으로 끝나는 이야기"),
    Triple(WorkType.Series, Glyph.Stack, "회차마다 이어지는 이야기"),
    Triple(WorkType.ShortForm, Glyph.Portrait, "세로로 보는 짧은 영상"),
    Triple(WorkType.MusicVideo, Glyph.Music, "음악과 함께 보는 영상"),
    Triple(WorkType.Commercial, Glyph.Megaphone, "감각적인 광고 영상"),
)

@Composable
private fun Formats(selection: Set<WorkType>, onToggle: (WorkType) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp), Arrangement.spacedBy(10.dp)) {
        formats.forEach { (type, glyph, detail) ->
            val isSelected = type in selection
            ChoiceRow(type.label, detail, isSelected, Role.Checkbox, { onToggle(type) }) {
                Box(Modifier.size(48.dp).background(Theme.brand.copy(alpha = if (isSelected) 1f else 0.16f), RoundedCornerShape(14.dp)), Alignment.Center) {
                    GlyphIcon(glyph, tint = if (isSelected) Color.White else Theme.brandBright)
                }
            }
        }
    }
}

@Composable
private fun Building(genres: List<Genre>) {
    val spread = remember { Animatable(0f) }
    LaunchedEffect(Unit) { spread.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 120f)) }
    Column(Modifier.fillMaxSize().padding(16.dp), Arrangement.spacedBy(34.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        val cards = genres.take(5)
        Box(Modifier.height(220.dp), Alignment.Center) {
            cards.forEachIndexed { index, genre ->
                val place = (index - (cards.size - 1) / 2f) * spread.value
                Image(
                    painterResource(genre.picture),
                    null,
                    Modifier.offset((place * 44).dp, (abs(place) * 10).dp).rotate(place * 9).size(130.dp, 180.dp).clip(RoundedCornerShape(18.dp)),
                    contentScale = ContentScale.Crop,
                )
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("취향에 맞는 작품을 고르고 있어요", style = Type.title2, textAlign = TextAlign.Center)
            Text(genres.take(3).joinToString(", ") { it.label }.ifEmpty { "곧 시작할게요" }, style = Type.subheadline, color = Theme.secondary)
        }
        Spinner()
    }
}
