import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, AudioMode } from './types';
import { audioEngine } from './services/audioService';
import { visionService } from './services/visionService';
import Visualizer from './components/Visualizer';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [tension, setTension] = useState<number>(0);
  const [audioMode, setAudioMode] = useState<AudioMode>('wind');
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number>(0);

  // Start Experience
  const handleStart = async () => {
    try {
      setAppState(AppState.LOADING);
      
      // 1. Init Audio
      await audioEngine.init(audioMode);

      // 2. Init Vision
      await visionService.init();
      
      // 3. Setup Camera
      // Mobile Optimization: Use 'facingMode: user' for front camera
      // and 'ideal' constraints to prevent OverconstrainedError on some phones.
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: "user",
          width: { ideal: 640 }, 
          height: { ideal: 480 } 
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.addEventListener('loadeddata', () => {
            visionService.start(videoRef.current!);
            setAppState(AppState.RUNNING);
            loop();
        });
      }

    } catch (e) {
      console.error(e);
      setAppState(AppState.ERROR);
    }
  };

  const loop = useCallback(() => {
    // Detect tension from video
    const currentTension = visionService.detect();
    
    setTension(prev => {
        // If tension is -1 (no hand), target 0 (Relaxed)
        const target = currentTension === -1 ? 0 : currentTension;
        
        // Asymmetric Smoothing
        if (target > prev) {
            // TENSING (Attack): Gradual increase
            // 0.05 is smooth but responsive (feeling of building pressure)
            return prev + (target - prev) * 0.05;
        } else {
            // RELAXING (Decay): Very slow release
            // 0.005 is extremely slow (feeling of slow exhale/drifting)
            return prev + (target - prev) * 0.005;
        }
    });

    requestRef.current = requestAnimationFrame(loop);
  }, []);

  // Update Audio Engine when tension state changes
  useEffect(() => {
    if (appState === AppState.RUNNING) {
      audioEngine.setTension(tension);
    }
  }, [tension, appState]);

  // Clean up
  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      audioEngine.stop();
    };
  }, []);

  return (
    // Mobile Layout Fix: Use h-[100dvh] to account for mobile browser address bars
    <div className="relative w-full h-[100dvh] overflow-hidden text-slate-700 font-sans selection:bg-transparent">
      
      {/* Background Visualizer */}
      <Visualizer tension={tension} />

      {/* Hidden Video Input */}
      <video 
        ref={videoRef} 
        className="absolute bottom-4 right-4 w-32 h-24 object-cover rounded-lg opacity-20 hover:opacity-100 transition-opacity z-50 pointer-events-auto" 
        autoPlay 
        playsInline 
        muted 
        style={{ transform: 'scaleX(-1)' }} 
      />

      {/* Intro Screen */}
      {appState === AppState.IDLE && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#F0EBE5]/90 backdrop-blur-sm transition-opacity duration-1000">
          <div className="text-center p-8 max-w-lg">
            <h1 className="text-5xl font-extralight mb-4 tracking-wider text-[#6E7C85]">Nebula Breath</h1>
            <p className="text-[#8D9FAD] text-xl mb-8 font-light leading-relaxed">
              A space to visualize your body's tension.<br/>
              <span className="text-sm mt-2 block opacity-75">Make a fist to tense. Open your hand to relax.</span>
            </p>

            {/* Audio Mode Selection */}
            <div className="flex justify-center gap-4 mb-10">
              <button
                onClick={() => setAudioMode('wind')}
                className={`px-6 py-2 rounded-full transition-all border border-[#8FA39D]/30 ${
                  audioMode === 'wind' 
                    ? 'bg-[#8FA39D] text-white shadow-md' 
                    : 'bg-white/40 text-[#6E7C85] hover:bg-white/60'
                }`}
              >
                Wind
              </button>
              <button
                onClick={() => setAudioMode('music')}
                className={`px-6 py-2 rounded-full transition-all border border-[#8FA39D]/30 ${
                  audioMode === 'music' 
                    ? 'bg-[#8FA39D] text-white shadow-md' 
                    : 'bg-white/40 text-[#6E7C85] hover:bg-white/60'
                }`}
              >
                Music
              </button>
            </div>

            <button 
              onClick={handleStart}
              className="px-10 py-4 bg-[#8FA39D] text-white rounded-full text-xl shadow-xl hover:bg-[#7e918b] transition-all transform hover:scale-105 outline-none focus:ring-4 ring-[#B6A6A0]/50 tracking-wide"
            >
              Start Experience
            </button>
          </div>

          {/* Signature: Bottom Left (Start Screen Only) */}
          <div className="absolute bottom-6 left-8 text-sm font-light text-[#6E7C85] opacity-60 tracking-widest pointer-events-none select-none">
            Designed by EP $
          </div>
        </div>
      )}

      {/* Loading State */}
      {appState === AppState.LOADING && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#F0EBE5]">
          <div className="flex flex-col items-center animate-pulse">
             <div className="w-16 h-16 border-4 border-[#8FA39D] border-t-transparent rounded-full animate-spin mb-6"></div>
             <p className="text-[#6E7C85] text-lg font-light tracking-widest">CONNECTING SENSES...</p>
          </div>
        </div>
      )}
      
      {/* Error State */}
      {appState === AppState.ERROR && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#F0EBE5]">
          <div className="text-center p-6 text-red-400">
            <p className="text-xl mb-2">Access Denied</p>
            <p className="text-sm text-[#8D9FAD]">Please allow camera permissions to continue.</p>
          </div>
        </div>
      )}

      {/* HUD: Tension Bar */}
      {appState === AppState.RUNNING && (
        <div className="absolute bottom-12 left-0 w-full flex justify-center pointer-events-none z-20 px-8">
          <div className="w-full max-w-2xl bg-white/40 backdrop-blur-md p-6 rounded-2xl shadow-lg border border-white/50 flex flex-col gap-3">
            
            {/* Labels */}
            <div className="flex justify-between text-[#6E7C85] font-semibold tracking-widest text-sm uppercase">
              <span>Relax</span>
              <span>Tense</span>
            </div>

            {/* The Bar Container */}
            <div className="relative w-full h-6 bg-[#E0DCD5] rounded-full overflow-hidden shadow-inner">
              
              {/* The Fill */}
              {/* Note: Removed CSS transition for width to allow the JS smoothing (physics) to drive the animation directly without lag. */}
              <div 
                className="absolute top-0 left-0 h-full rounded-full"
                style={{ 
                  width: `${tension * 100}%`,
                  background: `linear-gradient(90deg, #8FA39D 0%, #B6A6A0 50%, #E29578 100%)`
                }}
              />

              {/* Optional: Indicator Glow at the tip */}
              <div 
                className="absolute top-0 h-full w-2 bg-white/50 blur-[2px]"
                style={{ 
                  left: `calc(${tension * 100}% - 4px)`,
                  opacity: tension > 0.05 ? 1 : 0 
                }}
              />
            </div>

            <div className="text-center text-xs text-[#8D9FAD]/80 mt-1 font-light">
              {tension < 0.3 ? "Breathing deeply..." : tension > 0.7 ? "Holding tension..." : "Noticing change..."}
            </div>
            
          </div>
        </div>
      )}
    </div>
  );
};

export default App;