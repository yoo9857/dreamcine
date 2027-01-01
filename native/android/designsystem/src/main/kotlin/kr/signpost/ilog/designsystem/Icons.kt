package kr.signpost.ilog.designsystem

import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * 앱이 쓰는 그림의 전부. 이름이 틀리면 컴파일되지 않는다.
 * ilog 가족은 `tools/icons/icons.py` 가 만든다. 앱 로고의 재생 삼각형([mark])이 여러 그림에 똑같이 들어 있다. 나머지 작은 기호는 Lucide(ISC)다.
 */
enum class Glyph(@param:DrawableRes internal val line: Int, @param:DrawableRes internal val fill: Int = line, @param:DrawableRes internal val mark: Int? = null) {
    Sparkles(R.drawable.ic_sparkles, R.drawable.ic_sparkles_fill, R.drawable.ic_sparkles_mark),
    Picks(R.drawable.ic_picks, R.drawable.ic_picks_fill, R.drawable.ic_picks_mark),
    PlayBox(R.drawable.ic_play_box, R.drawable.ic_play_box_fill, R.drawable.ic_play_box_mark),
    Home(R.drawable.ic_home, R.drawable.ic_home_fill, R.drawable.ic_home_mark),
    Gift(R.drawable.ic_gift, R.drawable.ic_gift_fill, R.drawable.ic_gift_mark),
    Person(R.drawable.ic_person, R.drawable.ic_person_fill, R.drawable.ic_person_mark),
    People(R.drawable.ic_people),
    Credit(R.drawable.ic_credit, R.drawable.ic_credit_fill, R.drawable.ic_credit_mark),
    Heart(R.drawable.ic_heart, R.drawable.ic_heart_fill),
    Play(R.drawable.ic_play, R.drawable.ic_play_fill),
    Pause(R.drawable.ic_pause, R.drawable.ic_pause_fill),
    Next(R.drawable.ic_next, R.drawable.ic_next_fill),
    Fast(R.drawable.ic_fast, R.drawable.ic_fast_fill),
    Back10(R.drawable.ic_back_10),
    Forward10(R.drawable.ic_forward_10),
    Expand(R.drawable.ic_expand),
    Collapse(R.drawable.ic_collapse),
    SoundOn(R.drawable.ic_volume_on),
    SoundOff(R.drawable.ic_volume_off),
    Share(R.drawable.ic_share),
    More(R.drawable.ic_more),
    Comment(R.drawable.ic_comment, mark = R.drawable.ic_comment_mark),
    Flag(R.drawable.ic_flag),
    Info(R.drawable.ic_info),
    ChevronUp(R.drawable.ic_chevron_up),
    ChevronDown(R.drawable.ic_chevron_down),
    ChevronLeft(R.drawable.ic_chevron_left),
    ChevronRight(R.drawable.ic_chevron_right),
    Close(R.drawable.ic_close),
    Plus(R.drawable.ic_plus),
    Minus(R.drawable.ic_minus),
    Search(R.drawable.ic_search),
    Check(R.drawable.ic_check),
    Circle(R.drawable.ic_circle, R.drawable.ic_check_circle_fill),
    Warning(R.drawable.ic_warning),
    Shield(R.drawable.ic_shield),
    Lock(R.drawable.ic_lock),
    Film(R.drawable.ic_film, mark = R.drawable.ic_film_mark),
    Stack(R.drawable.ic_stack, mark = R.drawable.ic_stack_mark),
    Portrait(R.drawable.ic_portrait, mark = R.drawable.ic_portrait_mark),
    Music(R.drawable.ic_music),
    Megaphone(R.drawable.ic_megaphone),
    Flame(R.drawable.ic_flame, R.drawable.ic_flame_fill),
    Verified(R.drawable.ic_verified, R.drawable.ic_verified_fill),
    Clock(R.drawable.ic_clock),
    Bell(R.drawable.ic_bell),
    Studio(R.drawable.ic_studio, mark = R.drawable.ic_studio_mark),
    Chart(R.drawable.ic_chart, mark = R.drawable.ic_chart_mark),
    Tag(R.drawable.ic_tag),
    Download(R.drawable.ic_download),
    OpenOut(R.drawable.ic_open_out),
    Tune(R.drawable.ic_tune),
    NoSignal(R.drawable.ic_wifi_off),
    Wave(R.drawable.ic_wave),
    Trash(R.drawable.ic_trash),
    Settings(R.drawable.ic_settings),
    Mail(R.drawable.ic_mail),
    Document(R.drawable.ic_document),
    Gauge(R.drawable.ic_gauge),
}

@Composable
fun GlyphIcon(
    glyph: Glyph,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp,
    tint: Color = Theme.text,
    filled: Boolean = false,
    /** 글이 함께 있으면 비워 둔다. 화면 낭독기가 같은 말을 두 번 읽지 않는다. */
    description: String? = null,
    /** 그림 속 재생 삼각형의 색. 따로 정하지 않으면 그림과 같은 색이다. */
    mark: Color = tint,
) {
    val shape = painterResource(if (filled) glyph.fill else glyph.line)
    if (glyph.mark == null) {
        Icon(shape, description, modifier.size(size), tint)
    } else {
        Box(modifier.size(size)) {
            Icon(shape, description, Modifier.matchParentSize(), tint)
            Icon(painterResource(glyph.mark), null, Modifier.matchParentSize(), mark)
        }
    }
}

/** 채운 모양 위에 체크를 얹은 표시. 인증 배지와 고른 항목에 쓴다. */
@Composable
fun CheckedGlyph(glyph: Glyph, size: Dp, tint: Color, modifier: Modifier = Modifier, description: String? = null) {
    Box(modifier, Alignment.Center) {
        GlyphIcon(glyph, size = size, tint = tint, filled = true, description = description)
        GlyphIcon(Glyph.Check, size = size * 0.55f, tint = Color.White)
    }
}
