package kr.signpost.ilog.core.data

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kr.signpost.ilog.core.model.FeedItem
import kr.signpost.ilog.core.network.Api
import kr.signpost.ilog.core.network.ApiError
import kr.signpost.ilog.core.network.Endpoints
import kr.signpost.ilog.core.network.ErrorCode

data class Like(val isOn: Boolean, val count: Int)

data class Engagement(
    val likes: Map<String, Like> = emptyMap(),
    val follows: Map<String, Boolean> = emptyMap(),
    val likedCreators: Set<String> = emptySet(),
    val popularTop: List<String> = emptyList(),
    /** 이 앱에서 차단한 사람. 이미 받아 둔 목록에서도 바로 사라지게 한다. */
    val blocked: Set<String> = emptySet(),
) {
    fun like(id: String, isOn: Boolean, count: Int) = likes[id] ?: Like(isOn, count)

    fun like(item: FeedItem) = like(item.id, item.isLiked, item.likeCount)

    fun isFollowing(handle: String) = follows[handle] ?: false

    /** 인기 상위 세 작품의 순위. 인기 피드의 첫 쪽을 받은 곳이 알려 준다. */
    fun popularRank(id: String) = popularTop.indexOf(id).takeIf { it >= 0 }?.plus(1)
}

/**
 * 좋아요와 팔로우를 모든 화면이 함께 본다. 한 화면에서 누르면 다른 화면도 바뀐다.
 * 먼저 화면을 바꾸고, 서버가 거절하면 되돌린다.
 */
@Singleton
class EngagementStore @Inject constructor(private val api: Api) {
    private val mutable = MutableStateFlow(Engagement())
    val state: StateFlow<Engagement> = mutable.asStateFlow()

    /** 요청이 끝나기 전에 또 누르면 순서가 뒤집힐 수 있어 하나씩만 보낸다. */
    private val inFlight = MutableStateFlow(emptySet<String>())

    fun note(items: List<FeedItem>) = mutable.update { state ->
        val fresh = items.filterNot { "like-${it.id}" in inFlight.value }
        state.copy(
            likes = state.likes + fresh.associate { it.id to Like(it.isLiked, it.likeCount) },
            likedCreators = state.likedCreators + fresh.filter { it.isLiked }.map { it.creator.handle },
        )
    }

    /** 다른 사람으로 바뀌었다. 앞사람의 좋아요와 팔로우를 잊는다. 순위는 누구에게나 같다. */
    fun clear() = mutable.update { Engagement(popularTop = it.popularTop) }

    fun notePopular(items: List<FeedItem>) = mutable.update { it.copy(popularTop = items.take(3).map(FeedItem::id)) }

    suspend fun toggleLike(episodeId: String, current: Like) = exclusively("like-$episodeId") {
        val next = Like(!current.isOn, maxOf(0, current.count + if (current.isOn) -1 else 1))
        setLike(episodeId, next)
        val result = orRestore({ setLike(episodeId, current) }) { api.send(Endpoints.like(episodeId, next.isOn)) }
        result.likeCount?.let { setLike(episodeId, next.copy(count = it)) }
    }

    suspend fun toggleFollow(handle: String) = exclusively("follow-$handle") {
        val before = state.value.isFollowing(handle)
        setFollow(handle, !before)
        orRestore({ setFollow(handle, before) }) {
            try {
                api.send(Endpoints.follow(handle, !before))
            } catch (error: ApiError) {
                // 다른 기기에서 이미 바꿔 둔 것이면 원하는 상태와 같다.
                if (error.code != if (before) ErrorCode.SocialNotFollowing else ErrorCode.SocialAlreadyFollowing) throw error
            }
        }
    }

    suspend fun block(handle: String) = exclusively("block-$handle") {
        api.send(Endpoints.block(handle, on = true))
        mutable.update { it.copy(blocked = it.blocked + handle, follows = it.follows - handle) }
    }

    private fun setLike(id: String, like: Like) = mutable.update { it.copy(likes = it.likes + (id to like)) }

    private fun setFollow(handle: String, on: Boolean) = mutable.update { it.copy(follows = it.follows + (handle to on)) }

    private suspend fun <T> orRestore(restore: () -> Unit, work: suspend () -> T): T = try {
        work()
    } catch (error: ApiError) {
        restore()
        throw error
    } catch (error: CancellationException) {
        restore()
        throw error
    }

    private suspend fun exclusively(key: String, work: suspend () -> Unit) {
        if (key in inFlight.value) return
        inFlight.update { it + key }
        try {
            work()
        } finally {
            inFlight.update { it - key }
        }
    }
}
