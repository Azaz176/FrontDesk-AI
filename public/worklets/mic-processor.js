// Captures microphone audio, downsamples to 16 kHz mono PCM16 and posts 32 ms frames.
class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.frame = new Int16Array(512);
    this.index = 0;
    this.phase = 0;
    this.acc = 0;
    this.count = 0;
    this.energy = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      // Averaging decimator: a cheap low-pass that is fine for speech.
      this.acc += channel[i];
      this.count++;
      this.phase += 1;
      if (this.phase < this.ratio) continue;
      this.phase -= this.ratio;
      const sample = Math.max(-1, Math.min(1, this.acc / this.count));
      this.acc = 0;
      this.count = 0;
      this.energy += sample * sample;
      this.frame[this.index++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      if (this.index === this.frame.length) {
        const rms = Math.sqrt(this.energy / this.frame.length);
        this.port.postMessage({ pcm: this.frame.buffer, rms }, [this.frame.buffer]);
        this.frame = new Int16Array(512);
        this.index = 0;
        this.energy = 0;
      }
    }
    return true;
  }
}

registerProcessor("mic-processor", MicProcessor);
