// Plays 24 kHz PCM16 chunks from the voice agent. Posting "clear" flushes the queue (barge-in).
class PlayerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.offset = 0;
    this.playing = false;
    this.tick = 0;
    this.port.onmessage = (event) => {
      if (event.data === "clear") {
        this.queue = [];
        this.offset = 0;
        return;
      }
      const pcm = new Int16Array(event.data);
      const samples = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
      this.queue.push(samples);
    };
  }

  process(_inputs, outputs) {
    const out = outputs[0][0];
    let energy = 0;
    for (let i = 0; i < out.length; i++) {
      const current = this.queue[0];
      if (!current) {
        out[i] = 0;
        continue;
      }
      const sample = current[this.offset++];
      out[i] = sample;
      energy += sample * sample;
      if (this.offset >= current.length) {
        this.queue.shift();
        this.offset = 0;
      }
    }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    const playing = this.queue.length > 0;
    if (playing !== this.playing || ++this.tick % 6 === 0) {
      this.playing = playing;
      this.port.postMessage({ playing, rms: Math.sqrt(energy / out.length) });
    }
    return true;
  }
}

registerProcessor("player-processor", PlayerProcessor);
