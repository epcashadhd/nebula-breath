export enum AppState {
  IDLE = 'IDLE',
  LOADING = 'LOADING',
  RUNNING = 'RUNNING',
  ERROR = 'ERROR'
}

export type AudioMode = 'wind' | 'music';

export interface AudioEngine {
  init: (mode: AudioMode) => Promise<void>;
  setTension: (tension: number) => void;
  stop: () => void;
  resume: () => void;
}

export interface HandTrackerResult {
  tension: number; // 0 (relaxed) to 1 (tense)
  isHandDetected: boolean;
}

export interface VisualizerProps {
  tension: number;
}