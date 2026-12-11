/**
 * Lightweight browser-native Web Audio API lip-sync analyzer + zero-permission
 * simulated speech envelope generator.
 */
export class AudioLipSync {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;
  private smoothedLevel = 0;
  private simTime = 0;

  get isMicActive(): boolean {
    return this.stream !== null;
  }

  async startMic(): Promise<void> {
    if (this.stream) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器不支持麦克风采集 (MediaDevices API 不可用)');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.45;
    source.connect(analyser);

    this.stream = stream;
    this.audioCtx = ctx;
    this.analyser = analyser;
    this.dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }

  stopMic(): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.dataArray = null;
    this.smoothedLevel = 0;
  }

  sampleLevel(mode: 'off' | 'mic' | 'simulate', gain: number, dt: number): number {
    if (mode === 'off') {
      this.smoothedLevel = Math.max(0, this.smoothedLevel - dt * 6);
      return this.smoothedLevel;
    }

    if (mode === 'simulate') {
      this.simTime += dt;
      // Organic syllable cadence with brief natural pauses
      const phrase = Math.sin(this.simTime * 1.4) > -0.45 ? 1 : 0.08;
      const syllable =
        Math.abs(Math.sin(this.simTime * 8.2)) * 0.6 +
        Math.abs(Math.sin(this.simTime * 13.7 + 0.8)) * 0.4;
      const target = Math.min(1, phrase * syllable * 0.85 * Math.min(gain, 2));
      this.smoothedLevel += (target - this.smoothedLevel) * Math.min(1, dt * 16);
      return this.smoothedLevel;
    }

    // Mic mode
    if (!this.analyser || !this.dataArray) {
      return 0;
    }

    this.analyser.getByteTimeDomainData(this.dataArray);
    let sumSq = 0;
    for (let i = 0; i < this.dataArray.length; i++) {
      const normalized = (this.dataArray[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / this.dataArray.length);
    // Noise gate around 0.018
    const gated = Math.max(0, rms - 0.018) * 6.5 * gain;
    const clamped = Math.min(1, gated);
    const rate = clamped > this.smoothedLevel ? 24 : 12;
    this.smoothedLevel += (clamped - this.smoothedLevel) * Math.min(1, dt * rate);
    return this.smoothedLevel;
  }

  destroy(): void {
    this.stopMic();
  }
}
