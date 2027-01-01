package kr.signpost.ilog.core.network

import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.JsonElement

enum class HttpMethod(val wire: String) { Get("GET"), Post("POST"), Put("PUT"), Patch("PATCH"), Delete("DELETE") }

/** 요청 하나의 완전한 설명. 응답 타입까지 묶여 있어 호출부에서 형식을 틀릴 수 없다. */
data class Endpoint<T>(
    /** 조각마다 따로 인코딩한다. 태그에 `/` 나 한글이 있어도 경로가 깨지지 않는다. */
    val path: List<String>,
    /** 본문을 읽는 법. `null` 이면 본문이 없거나 쓰지 않는 응답이다. */
    val response: KSerializer<T>?,
    val method: HttpMethod = HttpMethod.Get,
    val query: List<Pair<String, String>> = emptyList(),
    val body: JsonElement? = null,
    /** JSON 대신 보내는 양식. Auth.js 만 이것을 받는다. */
    val form: Map<String, String>? = null,
    val headers: Map<String, String> = emptyMap(),
)
