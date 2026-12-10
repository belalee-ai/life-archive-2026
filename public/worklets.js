// AudioWorklet：麦克风采集（→16k PCM S16LE 20ms 分片）与下行播放队列（可瞬间清空）

class MicCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.out = new Int16Array(320); // 20ms @16k
    this.n = 0;
    this.sumSq = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    // 线性插值重采样到 16k
    while (this.pos < ch.length) {
      const i = Math.floor(this.pos);
      const f = this.pos - i;
      const a = ch[i], b = i + 1 < ch.length ? ch[i + 1] : ch[i];
      const s = Math.max(-1, Math.min(1, a + (b - a) * f));
      this.sumSq += s * s;
      this.out[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.n === 320) {
        const rms = Math.sqrt(this.sumSq / 320);
        this.port.postMessage({ pcm: this.out.buffer, rms }, [this.out.buffer]);
        this.out = new Int16Array(320);
        this.n = 0;
        this.sumSq = 0;
      }
      this.pos += this.ratio;
    }
    this.pos -= ch.length;
    return true;
  }
}

class PcmPlayer extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = []; // {data: Float32Array, off}
    this.played = 0; // 已播放样本数（当前 run）
    this.reportEvery = Math.round(sampleRate / 20);
    this.sinceReport = 0;
    this.wasPlaying = false;
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'push') this.queue.push({ data: m.data, off: 0 });
      else if (m.type === 'clear') {
        this.queue = [];
        this.port.postMessage({ type: 'cleared', played: this.played });
        this.played = 0;
        this.wasPlaying = false;
      } else if (m.type === 'reset') this.played = 0;
    };
  }
  process(_inputs, outputs) {
    const out = outputs[0][0];
    let w = 0;
    while (w < out.length && this.queue.length) {
      const q = this.queue[0];
      const n = Math.min(out.length - w, q.data.length - q.off);
      out.set(q.data.subarray(q.off, q.off + n), w);
      w += n; q.off += n; this.played += n;
      if (q.off >= q.data.length) this.queue.shift();
    }
    for (let i = w; i < out.length; i++) out[i] = 0;
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    this.sinceReport += out.length;
    const playing = this.queue.length > 0;
    if (this.sinceReport >= this.reportEvery || (this.wasPlaying && !playing)) {
      this.sinceReport = 0;
      this.port.postMessage({ type: 'tick', played: this.played, playing });
    }
    this.wasPlaying = playing;
    return true;
  }
}

registerProcessor('mic-capture', MicCapture);
registerProcessor('pcm-player', PcmPlayer);
