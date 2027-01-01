package kr.signpost.ilog.feature.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kr.signpost.ilog.core.data.Settings
import kr.signpost.ilog.core.model.Audience
import kr.signpost.ilog.core.model.TasteProfile
import kr.signpost.ilog.designsystem.Chip
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.AudiencePicker
import kr.signpost.ilog.shared.ClearHistoryDialog
import kr.signpost.ilog.shared.LocalStores
import kr.signpost.ilog.shared.TasteSurvey
import kr.signpost.ilog.shared.settings

@Composable
fun ViewingSettingsScreen() {
    val router = LocalRouter.current
    val stores = LocalStores.current
    val current = settings()
    val history by stores.history.entries.collectAsStateWithLifecycle()
    val activity by stores.activity.days.collectAsStateWithLifecycle()
    var confirmsClear by remember { mutableStateOf(false) }
    var picksTaste by rememberSaveable { mutableStateOf(false) }
    if (picksTaste) {
        val before = remember { current.taste }
        return TasteSurvey({
            picksTaste = false
            if (stores.settings.now.taste != before) router.say("추천에 새 취향을 반영했어요.")
        })
    }

    FloatingBarScreen(router::back, Modifier.background(Theme.background), title = "관람 설정") {
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).statusBarsPadding().navigationBarsPadding().padding(top = floatingBarHeight + 8.dp, bottom = 32.dp).padding(horizontal = Theme.gutter),
            Arrangement.spacedBy(34.dp),
            Alignment.CenterHorizontally,
        ) {
            Part("관람 연령", "고른 연령보다 높은 등급의 작품은 목록과 검색에 나오지 않아요.") { AudiencePicker(current.audience, {
                stores.settings.update { old -> old.watchedBy(it) }
                if (it.mayBeUnderFourteen) stores.activity.clear()
            }) }
            Part("추천 취향") {
                Text(current.taste.summary, style = Type.subheadline, color = Theme.secondary)
                Chip("다시 고르기", { picksTaste = true })
            }
            if (!current.audience.mayBeUnderFourteen) {
                Part("맞춤 추천과 내 활동", "본 작품으로 추천 순서를 정하고, 본 시간을 보너스 탭에 모아 보여 드려요. 기록은 이 기기에만 있고 서버로 보내지 않아요.") {
                    Toggle("내 활동 기록하기", current.recordsActivity) { isOn -> stores.settings.update { it.copy(recordsActivity = isOn) } }
                }
            }
            Part("데이터", "모바일 데이터에서는 낮은 화질로 재생하고, 누르지 않은 영상은 미리 받지 않아요.") {
                Toggle("데이터 아끼기", current.savesData) { isOn -> stores.settings.update { it.copy(savesData = isOn) } }
            }
            Part("시청 기록", "이어보기와 최근 본 작품에 쓰는 기록이에요. 최근 100편까지 이 기기에만 남아요.") {
                val hasRecords = history.isNotEmpty() || activity.isNotEmpty()
                Chip(if (hasRecords) "시청 기록 지우기" else "지울 기록이 없어요", { confirmsClear = hasRecords })
            }
        }
    }
    if (confirmsClear) {
        ClearHistoryDialog { confirmsClear = false }
    }
}

/** 만 14세 미만일 수 있는 나이대로 바꾸면 맞춤 추천도 함께 끈다. */
private fun Settings.watchedBy(next: Audience) = copy(audience = next, recordsActivity = recordsActivity && !next.mayBeUnderFourteen)

private val TasteProfile?.summary: String
    get() {
        val names = this?.run { genres.sorted().map { it.label } + formats.sorted().map { it.label } }.orEmpty()
        return names.joinToString(", ").ifEmpty { "아직 고르지 않았어요. 고르면 좋아하는 장르의 작품이 먼저 나와요." }
    }

@Composable
private fun Part(title: String, note: String? = null, content: @Composable () -> Unit) {
    Column(Modifier.widthIn(max = 560.dp).fillMaxWidth(), Arrangement.spacedBy(14.dp)) {
        Text(title, Modifier.semantics { heading() }, style = Type.title3)
        content()
        note?.let { Text(it, style = Type.footnote, color = Theme.muted) }
    }
}

@Composable
private fun Toggle(label: String, isOn: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().toggleable(isOn, role = Role.Switch, onValueChange = onChange).heightIn(min = 48.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f), style = Type.body)
        Switch(
            isOn,
            null,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = Theme.brand,
                uncheckedThumbColor = Color.White,
                uncheckedTrackColor = Theme.veil(0.2f),
                uncheckedBorderColor = Color.Transparent,
            ),
        )
    }
}
