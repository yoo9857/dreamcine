package kr.signpost.ilog.core.data

import java.io.File
import kotlin.coroutines.CoroutineContext
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.getAndUpdate
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer

/** 사람마다 따로 두는 값의 자리. 아이디에 쓸 수 없는 글자를 붙여, 아이디가 guest 인 사람과 비회원이 섞이지 않는다. */
internal interface PersonalFiles<T> {
    fun read(owner: String?): T?

    fun write(owner: String?, value: T)
}

internal class PersonalFolder<T>(private val folder: File, private val serializer: KSerializer<T>) : PersonalFiles<T> {
    private fun file(owner: String?) = File(folder, if (owner == null) "guest.json" else "@$owner.json")

    override fun read(owner: String?) = JsonFile(file(owner), serializer).read()

    override fun write(owner: String?, value: T) = JsonFile(file(owner), serializer).write(value)
}

/**
 * 로그인한 사람에 딸린 값 하나. 사람이 바뀌면 그 사람의 것으로 바꾸고, 앞사람의 것은 보이지 않는다.
 * [merge] 는 파일을 읽는 사이에 새로 생긴 것과 읽은 것을 합친다.
 */
@OptIn(FlowPreview::class)
internal class PersonalValue<T>(
    private val files: PersonalFiles<T>,
    private val empty: T,
    owner: StateFlow<String?>,
    scope: CoroutineScope,
    private val io: CoroutineContext = Dispatchers.IO,
    private val merge: (recent: T, saved: T) -> T,
) {
    private data class Owned<T>(val owner: String?, val value: T, val isLoaded: Boolean = false)

    private val mutable = MutableStateFlow(Owned(owner.value, empty))
    val value: StateFlow<T> = mutable.map { it.value }.stateIn(scope, SharingStarted.Eagerly, empty)

    init {
        scope.launch {
            owner.collectLatest { next ->
                val before = mutable.getAndUpdate { if (it.owner == next) it else Owned(next, empty) }
                // 저장을 기다리던 것이 있을 수 있다. 다 읽지 못한 것으로 덮으면 기록이 사라지므로 그때는 쓰지 않는다.
                if (before.owner != next && before.isLoaded) withContext(NonCancellable + io) { files.write(before.owner, before.value) }
                val saved = withContext(io) { files.read(next) } ?: empty
                mutable.update { if (it.owner == next && !it.isLoaded) it.copy(value = merge(it.value, saved), isLoaded = true) else it }
                // 재생 중 자주 바뀌므로 모았다가 화면과 무관한 곳에서 쓴다.
                mutable.debounce(SAVE_DELAY_MS).collect { now -> if (now.owner == next && now.isLoaded) withContext(io) { files.write(next, now.value) } }
            }
        }
    }

    fun update(change: (T) -> T) = mutable.update { it.copy(value = change(it.value)) }

    private companion object {
        const val SAVE_DELAY_MS = 300L
    }
}
