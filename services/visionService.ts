import { FilesetResolver, HandLandmarker, HandLandmarkerResult } from "@mediapipe/tasks-vision";

export class VisionService {
  private handLandmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private lastVideoTime = -1;
  private lastTension = 0;
  
  async init(): Promise<void> {
    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
    );

    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numHands: 1
    });
  }

  start(videoElement: HTMLVideoElement) {
    this.video = videoElement;
  }

  detect(): number {
    if (!this.handLandmarker || !this.video) return 0;

    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const results = this.handLandmarker.detectForVideo(this.video, performance.now());
      this.lastTension = this.calculateTension(results);
    }
    return this.lastTension;
  }

  /**
   * Calculates tension based on hand openness.
   * 0 = Open Hand (Relaxed)
   * 1 = Closed Fist (Tense)
   */
  private calculateTension(results: HandLandmarkerResult): number {
    if (!results.landmarks || results.landmarks.length === 0) {
      // No hand detected, assume relaxed or maintain state. 
      // Returning -1 to indicate "no hand" to the consumer
      return -1; 
    }

    const landmarks = results.landmarks[0];
    
    // Key points: Wrist (0), Tips (4, 8, 12, 16, 20)
    const wrist = landmarks[0];
    const tips = [4, 8, 12, 16, 20];
    
    let totalDist = 0;
    
    tips.forEach(tipIdx => {
      const tip = landmarks[tipIdx];
      const dist = Math.sqrt(
        Math.pow(tip.x - wrist.x, 2) + 
        Math.pow(tip.y - wrist.y, 2) + 
        Math.pow(tip.z - wrist.z, 2)
      );
      totalDist += dist;
    });

    const avgDist = totalDist / 5;

    // Normalization logic (Heuristic based on typical hand coordinates)
    // Open hand avgDist is roughly 0.3 - 0.5 depending on Z depth
    // Closed fist avgDist is roughly 0.1 - 0.2
    
    // We invert the distance because Small Dist = High Tension
    const minClosed = 0.15;
    const maxOpen = 0.45;
    
    // Map avgDist to 0-1 range
    // If dist < minClosed (Fist) -> Tension 1
    // If dist > maxOpen (Open) -> Tension 0
    
    let tension = (maxOpen - avgDist) / (maxOpen - minClosed);
    tension = Math.max(0, Math.min(1, tension)); // Clamp

    return tension;
  }
}

export const visionService = new VisionService();