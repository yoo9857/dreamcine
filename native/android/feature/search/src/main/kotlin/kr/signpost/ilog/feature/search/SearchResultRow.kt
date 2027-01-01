package kr.signpost.ilog.feature.search

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import kr.signpost.ilog.core.data.Format
import kr.signpost.ilog.core.data.Links
import kr.signpost.ilog.core.model.EpisodeRef
import kr.signpost.ilog.core.model.SearchResult
import kr.signpost.ilog.designsystem.Avatar
import kr.signpost.ilog.designsystem.Glyph
import kr.signpost.ilog.designsystem.GlyphIcon
import kr.signpost.ilog.designsystem.RemoteImage
import kr.signpost.ilog.designsystem.Theme
import kr.signpost.ilog.designsystem.Type
import kr.signpost.ilog.designsystem.pressable
import kr.signpost.ilog.navigation.LocalRouter
import kr.signpost.ilog.navigation.Route
import kr.signpost.ilog.shared.caption
import kr.signpost.ilog.shared.rememberWebOpener

@Composable
internal fun SearchResultRow(result: SearchResult, onOpen: () -> Unit, modifier: Modifier = Modifier) {
    val router = LocalRouter.current
    val openWeb = rememberWebOpener()
    val partner = result.partnerPath
    Row(
        modifier.pressable(label = if (partner == null) "열기" else "웹에서 열기") {
            onOpen()
            if (partner == null) router.open(result.route) else openWeb(Links.page(partner))
        },
        Arrangement.spacedBy(14.dp),
        Alignment.CenterVertically,
    ) {
        val (title, caption) = when (result) {
            is SearchResult.SeriesHit -> {
                Picture(result.posterUrl)
                result.title to "시리즈 · ${result.creator.displayName}"
            }
            is SearchResult.EpisodeHit -> {
                Picture(result.episode.thumbUrl)
                result.episode.title to result.episode.caption
            }
            is SearchResult.UserHit -> {
                Avatar(result.avatarUrl, result.displayName, 60.dp)
                result.displayName to "@${result.handle} · 팔로워 ${Format.count(result.followerCount)}명"
            }
        }
        Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
            Text(title, style = Type.headline, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text(caption, style = Type.footnote, color = Theme.muted, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (partner != null) GlyphIcon(Glyph.OpenOut, size = 18.dp, tint = Theme.muted)
    }
}

@Composable
private fun Picture(url: String?) = RemoteImage(url, Modifier.size(128.dp, 72.dp).clip(RoundedCornerShape(Theme.Radius.small)))

private val SearchResult.route: Route
    get() = when (this) {
        is SearchResult.SeriesHit -> Route.Series(seriesId, creator)
        is SearchResult.EpisodeHit -> Route.Watch(EpisodeRef(episode))
        is SearchResult.UserHit -> Route.Creator(user)
    }
