package kr.signpost.ilog.feature.bonus

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import javax.inject.Inject
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.PagedList
import kr.signpost.ilog.core.data.Phase
import kr.signpost.ilog.core.data.RewardsStore
import kr.signpost.ilog.core.model.CreditEntry
import kr.signpost.ilog.core.model.CreditKind
import kr.signpost.ilog.designsystem.FailureView
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.MoreRow
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.R as DesignR
import kr.signpost.ilog.designsystem.RowSkeleton
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.floatingBarHeight
import kr.signpost.ilog.designsystem.semibold
import kr.signpost.ilog.designsystem.tabular
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.shared.RetryWhenOnline

@HiltViewModel
class CreditHistoryViewModel @Inject constructor(rewards: RewardsStore) : ViewModel() {
    val list = PagedList(CreditEntry::id) { rewards.history(it) }

    init {
        load()
    }

    fun load() {
        viewModelScope.launch { list.reload() }
    }

    fun loadMore() {
        viewModelScope.launch { list.loadMore() }
    }
}

/** 크레딧이 들어오고 나간 내역. 날짜마다 묶어 통장처럼 보여 준다. */
@Composable
fun CreditHistoryScreen(model: CreditHistoryViewModel = hiltViewModel()) {
    val router = LocalRouter.current
    val state by model.list.state.collectAsStateWithLifecycle()
    val days = remember(state.items) { state.items.groupBy { it.at.toLocalDate() }.entries.toList() }
    FloatingBarScreen(router::back, Modifier.background(Theme.background), title = "크레딧 내역") {
        LazyColumn(
            Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding(),
            contentPadding = PaddingValues(top = floatingBarHeight, bottom = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val phase = state.phase
            when {
                phase is Phase.Failed -> item {
                    RetryWhenOnline(phase.error, model::load)
                    FailureView(phase.error, model::load)
                }
                state.items.isEmpty() && phase != Phase.Loaded -> item { RowSkeleton(6, Modifier.padding(Theme.gutter), 24.dp, 24.dp, 12.dp) }
                state.items.isEmpty() -> item { PromptView(Glyph.Credit, "아직 내역이 없어요", "출석하거나 룰렛을 돌리면 여기에 쌓여요.") }
            }
            days.forEach { (day, entries) ->
                item("day-$day") {
                    Row(row.padding(top = 20.dp, bottom = 4.dp)) {
                        Text(day.format(dayFormat), Modifier.weight(1f), style = Type.footnote.semibold, color = Theme.muted)
                        Text(signed(entries.sumOf { it.amount }), style = Type.footnote.tabular, color = Theme.muted)
                    }
                }
                items(entries, { it.id }) { EntryRow(it) }
            }
            if (state.canLoadMore || state.moreError != null) {
                item("more") {
                    LaunchedEffect(state.items.size) { model.loadMore() }
                    MoreRow(state.isLoadingMore, state.moreError, model::loadMore)
                }
            }
        }
    }
}

private val row = Modifier.widthIn(max = 640.dp).fillMaxWidth().padding(horizontal = Theme.gutter)
private val dayFormat = DateTimeFormatter.ofPattern("M월 d일 EEEE", Locale.KOREAN)
private val timeFormat = DateTimeFormatter.ofPattern("a h:mm", Locale.KOREAN)
private val CreditEntry.at: ZonedDateTime get() = Instant.ofEpochMilli(createdAt.toEpochMilliseconds()).atZone(ZoneId.systemDefault())

private fun signed(amount: Int) = "${if (amount > 0) "+" else ""}${numbers.format(amount)}"

@Composable
private fun EntryRow(entry: CreditEntry) {
    val (art, title) = when (entry.kind) {
        CreditKind.Attendance -> DesignR.drawable.art_gift to "출석"
        CreditKind.Roulette -> DesignR.drawable.art_wheel to "행운 룰렛"
        CreditKind.Ad -> DesignR.drawable.art_ad to "광고 시청"
        CreditKind.Mission -> DesignR.drawable.art_watch to "시청과 알림 보너스"
        CreditKind.Unlock -> DesignR.drawable.art_ticket to (entry.episode?.title ?: "작품 보기")
        CreditKind.Unknown -> DesignR.drawable.art_coins to "크레딧"
    }
    Row(row.heightIn(min = 60.dp).semantics(mergeDescendants = true) {}, Arrangement.spacedBy(13.dp), Alignment.CenterVertically) {
        Image(painterResource(art), null, Modifier.size(34.dp))
        Column(Modifier.weight(1f), Arrangement.spacedBy(1.dp)) {
            Text(title, style = Type.subheadline.semibold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(entry.at.format(timeFormat), style = Type.caption, color = Theme.muted)
        }
        Text(signed(entry.amount), style = Type.subheadline.semibold.tabular, color = if (entry.amount > 0) Theme.brandBright else Theme.text)
    }
}
