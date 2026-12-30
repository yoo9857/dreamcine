function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('invalid image'))
    }
    image.src = url
  })
}

/** 고른 그림의 가운데를 표지 비율로 자른다. JPEG 는 모든 브라우저가 만든다. */
export async function cropPoster(
  file: File,
  vertical: boolean,
): Promise<string> {
  const image = await loadImage(file)
  const width = vertical ? 1080 : 1600
  const height = vertical ? 1920 : 900
  const targetRatio = width / height
  const sourceRatio = image.naturalWidth / image.naturalHeight
  const sourceWidth =
    sourceRatio > targetRatio
      ? image.naturalHeight * targetRatio
      : image.naturalWidth
  const sourceHeight =
    sourceRatio > targetRatio
      ? image.naturalHeight
      : image.naturalWidth / targetRatio
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context === null) throw new Error('canvas unavailable')
  // JPEG 에는 투명이 없다. 비워 두면 검게 나온다.
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.drawImage(
    image,
    (image.naturalWidth - sourceWidth) / 2,
    (image.naturalHeight - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    0,
    0,
    width,
    height,
  )
  return canvas.toDataURL('image/jpeg', 0.9)
}
