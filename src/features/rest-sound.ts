let audio: AudioContext | undefined

/** Prepare sound in the tap handler, as mobile browsers require user activation. */
export async function prepareRestSound(): Promise<void> {
  const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
  if (audioSession) audioSession.type = 'ambient'
  audio ??= new AudioContext()
  if (audio.state === 'suspended') await audio.resume()
}

export function beep(completed: boolean): void {
  if (!audio || audio.state !== 'running') return
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()
  oscillator.frequency.value = completed ? 740 : 520
  gain.gain.setValueAtTime(0.04, audio.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + (completed ? 0.35 : 0.12))
  oscillator.connect(gain).connect(audio.destination)
  oscillator.start()
  oscillator.stop(audio.currentTime + (completed ? 0.35 : 0.12))
}
