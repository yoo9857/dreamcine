package kr.signpost.ilog.feature.bonus

import kr.signpost.ilog.core.model.Rewards

/** 지갑의 막대와 그 아래 두 마디. 막대는 언제나 다음 한 편 값을 향해 찬다. */
internal data class EpisodeGauge(val filled: Float, val isReached: Boolean, val goal: String, val count: String?) {
    companion object {
        fun of(rewards: Rewards): EpisodeGauge {
            val cost = maxOf(1, rewards.episodeCost)
            val balance = rewards.balance
            val rest = balance % cost
            val episodes = balance / cost
            if (episodes == 0) return EpisodeGauge(rest.toFloat() / cost, isReached = false, "한 편 값까지 ${cost - rest} 남았어요", "$rest / $cost")
            // 딱 떨어지게 모였을 때 막대가 비어 보이면 안 된다.
            val filled = if (rest == 0) 1f else rest.toFloat() / cost
            // VIP 는 크레딧을 쓰지 않으므로 "볼 수 있다" 고 하면 헷갈린다.
            val goal = if (rewards.vip.isActive) "${episodes}편 값이 모였어요" else "크레딧으로 ${episodes}편 볼 수 있어요"
            return EpisodeGauge(filled, isReached = true, goal, if (rest == 0) null else "다음 편까지 ${cost - rest}")
        }
    }
}
