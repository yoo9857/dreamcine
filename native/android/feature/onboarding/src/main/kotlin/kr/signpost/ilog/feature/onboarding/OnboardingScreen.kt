package kr.signpost.ilog.feature.onboarding

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.model.Audience
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.PrimaryButton
import kr.signpost.ilog.designsystem.R
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.shared.AudiencePicker
import kr.signpost.ilog.shared.LocalStores

private enum class Step { Audience, Activity }

/** 첫 실행. 관람 연령은 꼭 고르고, 활동 기록은 고르지 않아도 쓸 수 있다. 알림은 로그인과 함께 2단계에서 묻는다. */
@Composable
fun OnboardingScreen() {
    val settings = LocalStores.current.settings
    var step by rememberSaveable { mutableStateOf(Step.Audience) }
    var audience by rememberSaveable { mutableStateOf<Audience?>(null) }

    fun finish(records: Boolean) = settings.update { it.copy(isOnboarded = true, audience = audience ?: it.audience, recordsActivity = records) }
    BackHandler(step == Step.Activity) { step = Step.Audience }

    Box(Modifier.fillMaxSize().background(Theme.background)) {
        Cover()
        Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding(), horizontalAlignment = Alignment.CenterHorizontally) {
            Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).widthIn(max = 520.dp).padding(horizontal = 22.dp).padding(bottom = 20.dp), Arrangement.spacedBy(28.dp), Alignment.CenterHorizontally) {
                Image(painterResource(R.drawable.logo), "ilog", Modifier.padding(top = 34.dp).height(74.dp))
                AnimatedContent(step, transitionSpec = { fadeIn() + slideInHorizontally { it / 3 } togetherWith fadeOut() }, label = "step") { shown ->
                    when (shown) {
                        Step.Audience -> AudienceStep(audience) { audience = it }
                        Step.Activity -> ActivityStep()
                    }
                }
            }
            Column(Modifier.widthIn(max = 520.dp).fillMaxWidth().padding(horizontal = 22.dp, vertical = 14.dp), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
                Dots(step)
                if (step == Step.Audience) {
                    PrimaryButton(
                        "다음",
                        // 만 14세 미만일 수 있으면 활동 기록을 권하지 않고 끝낸다.
                        { if (audience?.mayBeUnderFourteen == true) finish(records = false) else step = Step.Activity },
                        Modifier.fillMaxWidth(),
                        enabled = audience != null,
                    )
                } else {
                    PrimaryButton("동의하고 시작", { finish(records = true) }, Modifier.fillMaxWidth())
                    // 거절도 같은 화면에서 똑같이 쉽게 할 수 있어야 한다.
                    Text("동의하지 않고 시작", Modifier.pressable { finish(records = false) }.padding(14.dp), style = Type.subheadline.semibold, color = Theme.secondary)
                }
            }
        }
    }
}

private val coverShade = Theme.fade(0f to Color.Black.copy(alpha = 0.35f), 0.5f to Theme.background.copy(alpha = 0.75f), 1f to Theme.background)

@Composable
private fun Cover() {
    Box(Modifier.fillMaxWidth().height(460.dp)) {
        Image(painterResource(R.drawable.cinema), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        Box(Modifier.fillMaxSize().background(coverShade))
    }
}

@Composable
private fun Dots(step: Step) {
    Row(Modifier.clearAndSetSemantics { contentDescription = "${Step.entries.size}단계 중 ${step.ordinal + 1}단계" }.padding(bottom = 4.dp), Arrangement.spacedBy(7.dp)) {
        Step.entries.forEach {
            val width by animateDpAsState(if (it == step) 24.dp else 7.dp, label = "dot")
            Box(Modifier.size(width, 7.dp).background(if (it == step) Theme.brandBright else Theme.veil(0.25f), CircleShape))
        }
    }
}

@Composable
private fun Heading(title: String, message: String) {
    Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
        Text(title, Modifier.semantics { heading() }, style = Type.title, textAlign = TextAlign.Center)
        Text(message, style = Type.body, color = Theme.secondary, textAlign = TextAlign.Center)
    }
}

@Composable
private fun AudienceStep(selection: Audience?, onSelect: (Audience) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Heading("관람 연령을 골라 주세요", "나이에 맞는 작품만 보여 드려요.\n설정에서 언제든 바꿀 수 있어요.")
        AudiencePicker(selection, onSelect)
        Note("ilog의 모든 작품에는 전체, 12, 15, 19세 등급이 붙어 있어요. 19세 이상 작품은 로그인하고 생년월일을 확인한 뒤에 볼 수 있어요.")
    }
}

@Composable
private fun ActivityStep() {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Heading("취향에 맞게 추천할까요?", "내가 본 작품을 바탕으로\n추천 순서를 정해 드려요.")
        Column(Modifier.background(Theme.veil(0.07f), RoundedCornerShape(Theme.Radius.large)).fillMaxWidth().padding(20.dp), Arrangement.spacedBy(20.dp)) {
            Point(Glyph.Chart, "무엇을 쓰나요", "어떤 작품을 어디까지 봤는지, 무엇에 좋아요를 눌렀는지")
            Point(Glyph.Portrait, "어디에 두나요", "이 기기 안에만 있어요. 추천을 위해 서버나 다른 회사로 보내지 않아요")
            Point(Glyph.Clock, "얼마나 두나요", "최근에 본 100편까지만 남아요. 설정에서 바로 지울 수도 있어요")
        }
        Note("선택 사항이에요. 동의하지 않아도 모든 작품을 볼 수 있고, 추천은 인기순으로 나와요.")
    }
}

@Composable
private fun Note(text: String) = Text(text, Modifier.fillMaxWidth(), style = Type.footnote, color = Theme.muted, textAlign = TextAlign.Center)

@Composable
private fun Point(glyph: Glyph, title: String, text: String) {
    Row(Modifier.semantics(mergeDescendants = true) {}, Arrangement.spacedBy(14.dp)) {
        GlyphIcon(glyph, size = 22.dp, tint = Theme.brandBright)
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, style = Type.headline)
            Text(text, style = Type.subheadline, color = Theme.secondary)
        }
    }
}
