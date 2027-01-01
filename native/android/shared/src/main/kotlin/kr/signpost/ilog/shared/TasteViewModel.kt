package kr.signpost.ilog.shared

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.core.data.SettingsStore
import kr.signpost.ilog.core.model.TasteProfile

@HiltViewModel
class TasteViewModel @Inject constructor(private val catalog: CatalogRepository, private val settings: SettingsStore) : ViewModel() {
    val initial = settings.now.taste ?: TasteProfile()

    /** 다시 고르다 건너뛰면 예전 취향을 지우지 않는다. */
    fun skip() = settings.update { if (it.taste == null) it.copy(taste = TasteProfile()) else it }

    /** 고른 장르의 작품을 실제로 찾는다. 너무 빨리 끝나 번쩍이지 않게 잠깐은 머문다. */
    fun finish(profile: TasteProfile, onDone: () -> Unit) {
        viewModelScope.launch {
            val pause = async { delay(1100.milliseconds) }
            val works = catalog.worksIn(profile.genres)
            pause.await()
            settings.update { it.copy(taste = profile, genreWorks = works) }
            onDone()
        }
    }
}
