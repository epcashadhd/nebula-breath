import { AUDIO_CONFIG } from '../constants';
import { AudioEngine } from '../types';

class WebAudioEngine implements AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private lfoGain: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;

  async init(mode: 'wind' | 'music'): Promise<void> {
    if (this.ctx) return;

    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Master Output
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 1.0;
    this.masterGain.connect(this.ctx.destination);

    // --- SOURCE SETUP ---
    let buffer: AudioBuffer;

    if (mode === 'music') {
      try {
        const response = await fetch('background.mp3');
        if (!response.ok) throw new Error('Background track not found');
        
        const arrayBuffer = await response.arrayBuffer();
        buffer = await this.ctx.decodeAudioData(arrayBuffer);
        console.log("Nebula Breath: Custom background track loaded.");
      } catch (e) {
        console.log("Nebula Breath: Failed to load music, falling back to wind.");
        buffer = this.createBrownNoise();
      }
    } else {
      // Wind Mode
      console.log("Nebula Breath: Using generative wind (brown noise).");
      buffer = this.createBrownNoise();
    }

    this.sourceNode = this.ctx.createBufferSource();
    this.sourceNode.buffer = buffer;
    this.sourceNode.loop = true;

    // 2. Filter (Lowpass) - The "Womb" Effect
    // Applied to the song/noise: Muffled when relaxed, Bright when tense.
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = AUDIO_CONFIG.filterMinFreq;
    this.filter.Q.value = 0.5; // No resonance, just flat attenuation

    // 3. VCA - Amplitude Modulation
    const vca = this.ctx.createGain();
    vca.gain.value = 1.5; 

    // 4. LFO - The "Breath/Heartbeat"
    this.lfo = this.ctx.createOscillator();
    this.lfo.type = 'sine';
    this.lfo.frequency.value = AUDIO_CONFIG.lfoMinFreq;

    // LFO Gain - Modulation depth
    this.lfoGain = this.ctx.createGain();
    this.lfoGain.gain.value = 0.3; 

    // Connections
    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(vca.gain);

    this.sourceNode.connect(this.filter);
    this.filter.connect(vca);
    vca.connect(this.masterGain);

    // Start
    this.sourceNode.start();
    this.lfo.start();
    
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  private createBrownNoise(): AudioBuffer {
    if (!this.ctx) throw new Error("AudioContext not initialized");
    const bufferSize = this.ctx.sampleRate * 2; 
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Stacking integration makes it very "brown"
      lastOut = (lastOut + (0.02 * white)) / 1.02; 
      data[i] = lastOut * 3.5; 
    }
    return buffer;
  }

  setTension(tension: number) {
    if (!this.ctx || !this.lfo || !this.filter) return;

    const t = Math.max(0, Math.min(1, tension)); 
    const now = this.ctx.currentTime;
    const rampTime = 0.3;

    // LFO Frequency: Slow breath (0.1Hz) -> Heartbeat (3Hz)
    const targetLfoFreq = AUDIO_CONFIG.lfoMinFreq + (AUDIO_CONFIG.lfoMaxFreq - AUDIO_CONFIG.lfoMinFreq) * t;
    this.lfo.frequency.linearRampToValueAtTime(targetLfoFreq, now + rampTime);

    // Filter Frequency: Deep Hum/Muffled (60Hz) -> Clear/Bright (350Hz+)
    // Note: For a song, we might want a slightly higher max freq to hear the details when tense.
    const maxFreq = 2000; // Increased max freq so song becomes clearer when tense
    const targetFilterFreq = AUDIO_CONFIG.filterMinFreq + (maxFreq - AUDIO_CONFIG.filterMinFreq) * t;
    this.filter.frequency.exponentialRampToValueAtTime(targetFilterFreq, now + rampTime);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  stop() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new WebAudioEngine();