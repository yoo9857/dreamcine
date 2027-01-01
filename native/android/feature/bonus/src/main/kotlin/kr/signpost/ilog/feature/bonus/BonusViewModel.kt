package kr.signpost.ilog.feature.bonus

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.RewardsStore
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.network.ApiError

@HiltViewModel
class BonusViewModel @Inject constructor(private val catalog: CatalogRepository, private val rewards: RewardsStore) : ViewModel() {
    private val mutableWorks = MutableStateFlow<List<FeedItem>>(emptyList())
    private val refreshing = MutableStateFlow(false)

    /** 크레딧으로 볼 작품. 받지 못하면 선반을 놓지 않는다. 이 화면의 주인공은 지갑이다. */
    val works: StateFlow<List<FeedItem>> = mutableWorks.asStateFlow()
    val isRefreshing: StateFlow<Boolean> = refreshing.asStateFlow()

    /** 화면에 돌아올 때마다. 작품을 보며 쓴 크레딧과 날짜가 바뀐 출석판을 맞춘다. */
    fun refresh() {
        viewModelScope.launch { rewards.refresh() }
        if (works.value.isEmpty()) viewModelScope.launch { loadWorks() }
    }

    fun pull() {
        viewModelScope.launch {
            refreshing.value = true
            rewards.refresh()
            loadWorks()
            refreshing.value = false
        }
    }

    private suspend fun loadWorks() = try {
        mutableWorks.value = catalog.popular()
    } catch (_: ApiError) {
        Unit
    }
}
