package kr.signpost.ilog.designsystem

import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

/** 끌어내려 새로 받기. 화면 끝까지 차는 목록이면 [indicator] 로 표시가 상태 막대를 피하게 한다. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Refreshable(isRefreshing: Boolean, onRefresh: () -> Unit, modifier: Modifier = Modifier, indicator: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    val pull = rememberPullToRefreshState()
    PullToRefreshBox(
        isRefreshing,
        onRefresh,
        modifier.fillMaxSize(),
        pull,
        indicator = { PullToRefreshDefaults.Indicator(pull, isRefreshing, indicator.align(Alignment.TopCenter), containerColor = Theme.overlay, color = Theme.text) },
        content = content,
    )
}
