# 자막 엔진

외국어 영상의 말소리를 받아써 한국어 자막으로 옮기는 프로그램입니다. 그래픽카드가 있는 PC에서
켜 두면 ilog 에 들어온 일감을 하나씩 가져와 처리합니다. PC 쪽 포트는 열지 않습니다.

## 필요한 것

- NVIDIA 그래픽카드 (메모리 12GB 기준으로 맞춤), Python 3.11, `ffmpeg`
- `pip install -r requirements.txt`
- 음성 인식 모델 `Systran/faster-whisper-large-v3` 의 파일 5개(약 3.1GB) → `models/faster-whisper-large-v3/`
- 번역 모델 `unsloth/gemma-4-12b-it-GGUF` 의 `gemma-4-12b-it-Q4_K_M.gguf` (약 7.1GB) → `models/`
- `ggml-org/llama.cpp` 의 `llama-…-bin-win-cuda-12.4-x64.zip` 과 `cudart-…-cuda-12.4-x64.zip` (약 0.8GB, b13813 으로 확인) → 둘 다 `bin/` 에 풉니다. 음성 인식도 이 폴더의 CUDA 파일을 씁니다.

받은 파일은 각 배포처가 공개한 SHA-256 과 맞춰 봅니다.

`bin/`, `models/`, `engine.env` 는 저장소에 올라가지 않습니다.

## 켜기

1. `engine.env.example` 을 `engine.env` 로 복사하고 `SUBTITLE_ENGINE_TOKEN` 을 서버와 같은 값으로 채웁니다.
2. `start.cmd` 를 실행합니다. 창을 닫으면 멈추고, 하던 일은 5분 뒤 다시 대기열로 돌아갑니다.

## 걸리는 시간 (RTX 3060 12GB, 2026-12-30)

- 1분 42초 영상: 185초 (사이트에 맡긴 뒤 저장까지)
- 10분 34초 영상: 17분 7초. 같은 PC 에서 웹 빌드를 함께 돌린 값이라 혼자 돌면 조금 빠르다.
- 대략 영상 길이의 1.6~2.2배다. 한 번에 번역하던 처음 방식은 0.5배였지만 틀린 문장이 더 많았다.
- 그래픽 메모리는 바탕 화면과 브라우저가 쓰는 양을 포함해 12GB 까지 찬다. 9.5GB 가 비어 있고 사용률이 25% 보다
  낮을 때만 일감을 받는다. 게임은 메모리를 남겨 두기도 해서 사용률도 함께 본다.
  일을 하는 중에 게임이나 렌더링을 켜면 양쪽이 모두 느려진다.

## 영상 하나만 시험하기

사이트 없이 파일 하나로 결과를 봅니다.

```
python engine.py --file video.mp4 --language ja --out out.vtt
```

## 검사

```
python -m unittest discover -s tests
```
