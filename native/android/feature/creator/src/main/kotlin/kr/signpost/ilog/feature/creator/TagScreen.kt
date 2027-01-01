package kr.signpost.ilog.feature.creator

import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kr.signpost.ilog.core.data.CatalogRepository
import kr.signpost.ilog.designsystem.FloatingBarScreen
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.PromptView
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.navigation.LocalRouter

@HiltViewModel(assistedFactory = TagViewModel.Factory::class)
class TagViewModel @AssistedInject constructor(@Assisted name: String, catalog: CatalogRepository) : WorksViewModel(catalog.tag(name)) {
    @AssistedFactory
    interface Factory {
        fun create(name: String): TagViewModel
    }
}

@Composable
fun TagScreen(name: String) {
    val model = hiltViewModel<TagViewModel, TagViewModel.Factory>(key = "tag-$name") { it.create(name) }
    FloatingBarScreen(LocalRouter.current::back, Modifier.background(Theme.background), title = "#$name") {
        WorkGrid(model, "tag", empty = { PromptView(Glyph.Tag, "이 태그의 작품이 없어요", "다른 태그를 둘러보세요.") })
    }
}
