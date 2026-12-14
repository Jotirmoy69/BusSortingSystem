// Client-side decode and trim with no ffmpeg: the selected range is played into a
// MediaStreamDestination and captured by a MediaRecorder, in real time.

function pickMimeType(): string {
  return ['audio/webm;codecs=opus', 'audio/webm'].find((type) => MediaRecorder.isTypeSupported(type)) ?? 'audio/webm'
}

export async function decodeToAudioBuffer(blob: Blob): Promise<AudioBuffer> {
  const context = new AudioContext()
  try {
    return await context.decodeAudioData(await blob.arrayBuffer())
  } finally {
    await context.close()
  }
}

export function isFullRange(start: number, end: number, duration: number): boolean {
  return start <= 0.05 && end >= duration - 0.05
}

export async function renderTrimmedRange(buffer: AudioBuffer, start: number, end: number): Promise<Blob> {
  const duration = Math.max(0.05, end - start)
  const context = new AudioContext()
  const destination = context.createMediaStreamDestination()
  const source = context.createBufferSource()
  source.buffer = buffer
  source.connect(destination)

  const mimeType = pickMimeType()
  const recorder = new MediaRecorder(destination.stream, { mimeType })
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  }
  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }))
  })

  recorder.start()
  source.start(0, start, duration)
  await new Promise((done) => setTimeout(done, duration * 1000 + 150))
  recorder.stop()
  source.stop()

  const blob = await stopped
  await context.close()
  return blob
}

/** A theme color as a plain value, since the waveform canvas cannot read CSS variables. */
export function themeColor(element: HTMLElement, token: string): string {
  const probe = element.ownerDocument.createElement('span')
  probe.style.color = `var(${token})`
  element.appendChild(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}
