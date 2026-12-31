#!/usr/bin/env bash
#
# O01_DEPLOY.md §2·§3 의 배포 절차.
#
#   scripts/ops/deploy.sh <commit-sha>
#
# 원칙 (O01 §1):
#   · 게이트 통과가 배포 조건    → CI 가 초록일 때만 이미지가 존재한다
#   · 이미지는 CI 가 빌드         → 여기서는 pull 만 한다. 서버에서 빌드 금지
#   · 태그는 커밋 SHA             → latest 금지
#   · 마이그레이션은 배포 전 별도  → 앱 시작 시 자동 마이그레이션 금지
#   · 롤백은 이미지 태그 교체      → 실패하면 직전 태그로 되돌린다
set -euo pipefail

readonly REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
readonly COMPOSE_FILE="${REPO_ROOT}/infra/compose/docker-compose.prod.yml"
readonly ENV_FILE="${REPO_ROOT}/.env"
readonly STATE_FILE="${REPO_ROOT}/.deploy-state"

# 헬스가 돌아올 때까지 기다리는 시간. 넘으면 롤백한다.
readonly HEALTH_TIMEOUT_SEC=120
readonly HEALTH_INTERVAL_SEC=3

log() { printf '\n=== %s\n' "$*"; }
fail() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

usage() {
  cat >&2 <<'USAGE'
사용법: scripts/ops/deploy.sh <commit-sha>

  <commit-sha>  CI 가 빌드한 이미지의 태그. 40자 또는 축약 SHA.

환경변수:
  REGISTRY        기본 ghcr.io/yoo9857/dreamcine
  DEPLOY_WORKER   1 이면 워커·스케줄러(media 프로파일)까지 배포한다.
                  apps/worker 가 생긴 뒤(T06)에만 의미가 있다.
  BACKUP_DIR      기본 $HOME/backups. 마이그레이션 직전 DB 덤프를 두는 곳.
USAGE
  exit 2
}

readonly INPUT_SHA="${1:-}"
[[ -n "${INPUT_SHA}" ]] || usage
[[ "${INPUT_SHA}" =~ ^[0-9a-f]{7,40}$ ]] ||
  fail "커밋 SHA 가 아닙니다: ${INPUT_SHA}"

# CI 는 **40자 전체 SHA** 로 태그한다 (`github.sha`). 사람은 보통 짧게 적으므로
# 여기서 풀어 준다. 풀지 않으면 `docker manifest inspect` 가 "없는 이미지" 로
# 실패하고, 원인이 "짧게 썼다" 라는 것을 알아채기 어렵다.
resolve_sha() {
  local input="$1"
  if [[ ${#input} -eq 40 ]]; then
    printf '%s' "${input}"
    return 0
  fi
  local resolved
  if resolved=$(git -C "${REPO_ROOT}" rev-parse --verify --quiet "${input}^{commit}" 2>/dev/null); then
    printf '%s' "${resolved}"
    return 0
  fi
  printf 'ERROR: 짧은 SHA 를 풀 수 없습니다: %s\n' "${input}" >&2
  printf '       git fetch 후 다시 시도하거나 40자 전체 SHA 를 쓰세요.\n' >&2
  exit 1
}

readonly SHA="$(resolve_sha "${INPUT_SHA}")"
readonly REGISTRY="${REGISTRY:-ghcr.io/yoo9857/dreamcine}"
readonly WEB_IMAGE="${REGISTRY}/web:${SHA}"
readonly WORKER_IMAGE="${REGISTRY}/worker:${SHA}"
readonly DEPLOY_WORKER="${DEPLOY_WORKER:-0}"
readonly BACKUP_DIR="${BACKUP_DIR:-${HOME}/backups}"

capacity_overlay() {
  local tier
  tier="$(sed -n 's/^[[:space:]]*CAPACITY_TIER[[:space:]]*=[[:space:]]*\([^#[:space:]]*\).*$/\1/p' "${ENV_FILE}" | tail -n 1)"
  case "${tier}" in
    T0) printf '%s' "${REPO_ROOT}/infra/compose/docker-compose.t0.yml" ;;
    T1) printf '%s' "${REPO_ROOT}/infra/compose/docker-compose.t1.yml" ;;
    *) fail "지원하지 않는 CAPACITY_TIER입니다: ${tier:-(없음)}" ;;
  esac
}

compose_with_web_image() {
  local web_image="$1"
  shift
  local profile=()
  local overlay
  overlay="$(capacity_overlay)"
  if [[ "${DEPLOY_WORKER}" == '1' ]]; then
    profile=(--profile media)
  fi
  env WEB_IMAGE="${web_image}" WORKER_IMAGE="${WORKER_IMAGE}" \
    docker compose --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" -f "${overlay}" \
    "${profile[@]}" "$@"
}

compose() {
  compose_with_web_image "${WEB_IMAGE}" "$@"
}

# 배포가 반복되면 immutable SHA 이미지가 서버에 쌓인다. 실행 중인 컨테이너가
# 참조하는 이미지는 Docker 가 제거하지 않으며, 나머지는 레지스트리에서 다시
# 받을 수 있으므로 pull 공간이 부족할 때만 안전하게 회수한다. 볼륨·DB·업로드
# 데이터와 컨테이너 자체는 이 정리 대상에 포함하지 않는다.
ensure_pull_space() {
  local free_kb
  free_kb="$(df -Pk "${REPO_ROOT}" | awk 'NR==2 {print $4}')"
  if ((free_kb >= 3 * 1024 * 1024)); then
    return 0
  fi

  printf 'WARN: pull 공간이 부족해 사용되지 않는 Docker 이미지를 정리합니다 (%sKiB)\n' \
    "${free_kb}"
  docker image prune --all --force

  free_kb="$(df -Pk "${REPO_ROOT}" | awk 'NR==2 {print $4}')"
  if ((free_kb < 3 * 1024 * 1024)); then
    fail "사용하지 않는 이미지를 정리한 뒤에도 디스크 여유가 3GiB 미만입니다 (${free_kb}KiB)"
  fi
  printf 'PASS: 이미지 정리 후 디스크 여유 %sKiB\n' "${free_kb}"
}

# ─────────────────────────────────────────────────────────────────────────────
# 0. 사전 확인 — O01 §3-0 "정상이 아닌 상태에서 배포하지 않는다.
#    장애 중 배포는 원인을 두 배로 만든다."
# ─────────────────────────────────────────────────────────────────────────────
preflight() {
  log '사전 확인'
  [[ -f "${COMPOSE_FILE}" ]] || fail "compose 파일이 없습니다: ${COMPOSE_FILE}"
  [[ -f "${ENV_FILE}" ]] || fail ".env 가 없습니다: ${ENV_FILE}"
  local overlay
  overlay="$(capacity_overlay)"
  [[ -f "${overlay}" ]] || fail "capacity overlay가 없습니다: ${overlay}"

  command -v docker >/dev/null || fail 'docker 가 없습니다'

  if [[ "${DEPLOY_WORKER}" == '1' ]]; then
    # compose 의 `:?` 를 여기로 옮겨왔다 — 프로파일을 켤 때만 검사한다.
    docker manifest inspect "${WORKER_IMAGE}" >/dev/null 2>&1 ||
      fail "워커 이미지를 찾을 수 없습니다: ${WORKER_IMAGE}"
  fi

  docker manifest inspect "${WEB_IMAGE}" >/dev/null 2>&1 ||
    fail "웹 이미지를 찾을 수 없습니다: ${WEB_IMAGE} (CI 가 초록이었습니까?)"

  local needs_pull=0
  docker image inspect "${WEB_IMAGE}" >/dev/null 2>&1 || needs_pull=1
  if [[ "${DEPLOY_WORKER}" == '1' ]]; then
    docker image inspect "${WORKER_IMAGE}" >/dev/null 2>&1 || needs_pull=1
  fi

  # 새 이미지 레이어를 받아야 할 때만 pull 여유를 요구한다. 대상 이미지가 이미
  # 로컬에 있으면 레지스트리 확인만 수행하므로 저용량 상태의 안전한 재배포를 막지 않는다.
  if ((needs_pull == 1)); then
    ensure_pull_space
  fi

  printf 'PASS: %s\n' "${WEB_IMAGE}"
}

previous_web_image() {
  [[ -f "${STATE_FILE}" ]] && grep -m1 '^WEB_IMAGE=' "${STATE_FILE}" |
    cut -d= -f2- || true
}

# ─────────────────────────────────────────────────────────────────────────────
# 1. 이미지 받기 — 교체 직전에 받아두면 다운타임이 pull 시간만큼 늘어난다.
# ─────────────────────────────────────────────────────────────────────────────
pull_images() {
  log '이미지 받기'
  docker pull "${WEB_IMAGE}"
  if [[ "${DEPLOY_WORKER}" == '1' ]]; then
    docker pull "${WORKER_IMAGE}"
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
# 2. 마이그레이션 — O01 §3-1. 앱 교체 **전에**, 1회성 컨테이너로.
#    컨테이너 여러 개가 동시에 마이그레이션하면 충돌한다.
# ─────────────────────────────────────────────────────────────────────────────
prisma_migrate() {
  docker run --rm \
    --env-file "${ENV_FILE}" \
    --network 'aidream_default' \
    "${WEB_IMAGE}" \
    node_modules/.bin/prisma migrate "$1" --schema prisma/schema.prisma </dev/null
}

# 적용할 마이그레이션이 있을 때만 DB 를 덤프한다. 덤프에는 개인정보가 들어 있어
# 필요 없는 배포에서는 만들지 않는다. 덤프가 없거나 읽히지 않으면 배포를 멈춘다.
backup_before_migration() {
  if prisma_migrate status; then
    printf 'PASS: 적용할 마이그레이션이 없어 덤프를 건너뜁니다\n'
    return 0
  fi

  log 'DB 덤프'
  local file
  file="${BACKUP_DIR}/aidream-before-${SHA:0:7}-$(date -u +%Y%m%d-%H%M%S).dump"
  mkdir -p "${BACKUP_DIR}"
  (
    umask 077
    compose exec -T postgres sh -c \
      'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' </dev/null >"${file}"
  ) || fail "DB 덤프 실패 — 배포를 중단합니다: ${file}"
  # 표준 입력으로 넘기면 pg_restore 가 목록만 읽고 닫아 파이프가 끊길 수 있다. 파일로 연다.
  docker run --rm --entrypoint pg_restore -v "${file}:/backup.dump:ro" \
    "$(docker inspect -f '{{.Config.Image}}' "$(compose ps -q postgres)")" \
    --list /backup.dump | grep 'TABLE DATA' >/dev/null ||
    fail "DB 덤프를 읽을 수 없습니다 — 배포를 중단합니다: ${file}"
  printf 'PASS: %s (%s bytes)\n' "${file}" "$(wc -c <"${file}" | tr -d ' ')"
}

migrate() {
  log '마이그레이션'
  compose up -d --wait postgres redis
  backup_before_migration
  prisma_migrate deploy ||
    fail '마이그레이션 실패 — 배포를 중단합니다. 구 코드는 구 스키마로 계속 동작합니다.'
}

# ─────────────────────────────────────────────────────────────────────────────
# 3. 교체 — 워커를 먼저 (그레이스풀), 그다음 웹.
# ─────────────────────────────────────────────────────────────────────────────
roll_services() {
  if [[ "${DEPLOY_WORKER}" == '1' ]]; then
    log '워커 교체 (진행 중인 트랜스코드를 죽이지 않는다)'
    compose up -d --no-deps worker scheduler
  fi

  log '웹 교체'
  compose up -d --no-deps --wait web caddy
}

# ─────────────────────────────────────────────────────────────────────────────
# 4. 헬스 확인 — 실패 시 롤백
# ─────────────────────────────────────────────────────────────────────────────
wait_healthy() {
  log '헬스 확인'
  local deadline=$((SECONDS + HEALTH_TIMEOUT_SEC))
  while ((SECONDS < deadline)); do
    if compose exec -T web node -e \
      "fetch('http://127.0.0.1:3000/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" \
      >/dev/null 2>&1; then
      printf 'PASS: /api/ready\n'
      return 0
    fi
    sleep "${HEALTH_INTERVAL_SEC}"
  done
  return 1
}

rollback() {
  local previous
  previous="$(previous_web_image)"
  if [[ -z "${previous}" ]]; then
    printf 'ERROR: 되돌릴 직전 이미지 기록이 없습니다. 수동 개입이 필요합니다.\n' >&2
    printf '       docker compose -f %s ps\n' "${COMPOSE_FILE}" >&2
    return 1
  fi
  log "롤백 → ${previous}"
  compose_with_web_image "${previous}" up -d --no-deps --wait web
  printf 'ROLLED BACK: %s\n' "${previous}" >&2
}

record_state() {
  {
    printf 'WEB_IMAGE=%s\n' "${WEB_IMAGE}"
    printf 'SHA=%s\n' "${SHA}"
  } >"${STATE_FILE}"
}

main() {
  preflight
  local previous
  previous="$(previous_web_image)"
  printf '직전: %s\n' "${previous:-(없음)}"

  pull_images
  migrate
  roll_services

  if ! wait_healthy; then
    printf 'ERROR: 헬스 확인이 %s초 안에 통과하지 못했습니다.\n' \
      "${HEALTH_TIMEOUT_SEC}" >&2
    rollback || true
    exit 1
  fi

  record_state
  log "배포 완료 — ${SHA}"
  printf '롤백하려면: scripts/ops/deploy.sh <직전 SHA>\n'
}

main "$@"
