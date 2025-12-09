import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { HandInteraction, ParticleShape } from '../types';

interface WebcamInputProps {
  onHandUpdate: (data: HandInteraction) => void;
  showDebug?: boolean;
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8], // Index
  [0, 9], [9, 10], [10, 11], [11, 12], // Middle
  [0, 13], [13, 14], [14, 15], [15, 16], // Ring
  [0, 17], [17, 18], [18, 19], [19, 20] // Pinky
];

const lerp = (start: number, end: number, factor: number) => {
  return start + (end - start) * factor;
};

// Global promise cache to prevent double-initialization in React Strict Mode
let globalLandmarkerPromise: Promise<HandLandmarker> | null = null;

export const WebcamInput: React.FC<WebcamInputProps> = ({ onHandUpdate, showDebug = false }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isModelLoading, setIsModelLoading] = useState(true);
  
  // Ref to hold the latest callback to avoid stale closures in the animation loop
  const onHandUpdateRef = useRef(onHandUpdate);

  const lastVideoTime = useRef(-1);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const isMountedRef = useRef(true);

  const gestureHoldCounter = useRef<number>(0);
  const lastDetectedGesture = useRef<ParticleShape | undefined>(undefined);
  const currentStableGesture = useRef<ParticleShape | undefined>(undefined);
  const GESTURE_THRESHOLD = 10; 

  const primaryHandLabel = useRef<string | null>(null);
  
  const smoothedState = useRef<HandInteraction>({
    centerX: 0.5, centerY: 0.5, spread: 1, rotationX: 0, rotationY: 0, isActive: false, numHands: 0
  });
  const targetState = useRef<HandInteraction>({
    centerX: 0.5, centerY: 0.5, spread: 1, rotationX: 0, rotationY: 0, isActive: false, numHands: 0
  });

  // Update the ref whenever the prop changes
  useEffect(() => {
    onHandUpdateRef.current = onHandUpdate;
  }, [onHandUpdate]);

  useEffect(() => {
    isMountedRef.current = true;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error("Browser API navigator.mediaDevices.getUserMedia not available");
        }
        
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            width: { ideal: 640 }, 
            height: { ideal: 480 },
            facingMode: "user" 
          } 
        });
        
        if (isMountedRef.current && videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener('loadeddata', () => {
             predictWebcam();
          });
        }
      } catch (err) {
        console.error("Camera Error:", err);
        if (isMountedRef.current) {
          setError("Camera access denied or not supported.");
        }
      }
    };

    const initLandmarker = async () => {
        if (!globalLandmarkerPromise) {
            globalLandmarkerPromise = (async () => {
                const vision = await FilesetResolver.forVisionTasks(
                    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm"
                );
                return await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                        delegate: "GPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 2
                });
            })();
        }
        return globalLandmarkerPromise;
    };

    const loadModel = async () => {
      try {
        const landmarker = await initLandmarker();

        if (isMountedRef.current) {
          landmarkerRef.current = landmarker;
          setIsModelLoading(false);
        }
      } catch (e) {
        console.error("MediaPipe Error:", e);
        // Reset promise on failure so we can try again on reload/remount
        globalLandmarkerPromise = null;
        if (isMountedRef.current) {
            const msg = e instanceof Error ? e.message : String(e);
            if (!msg.toLowerCase().includes("aborted")) {
                 setError("Failed to load AI model. Please refresh.");
            }
             setIsModelLoading(false);
        }
      }
    };

    startCamera();
    loadModel();

    return () => {
      isMountedRef.current = false;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      // Do not close the global landmarker instance as it is shared
      const video = videoRef.current;
      if (video && video.srcObject) {
         const tracks = (video.srcObject as MediaStream).getTracks();
         tracks.forEach(track => track.stop());
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drawHand = (landmarks: NormalizedLandmark[], ctx: CanvasRenderingContext2D, width: number, height: number, color: string) => {
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#ffffff';

    HAND_CONNECTIONS.forEach(([start, end]) => {
      const p1 = landmarks[start];
      const p2 = landmarks[end];
      ctx.beginPath();
      ctx.moveTo(p1.x * width, p1.y * height);
      ctx.lineTo(p2.x * width, p2.y * height);
      ctx.stroke();
    });

    landmarks.forEach((point) => {
      ctx.beginPath();
      ctx.arc(point.x * width, point.y * height, 3, 0, 2 * Math.PI);
      ctx.fill();
    });
  };

  const isFingerExtended = (landmarks: NormalizedLandmark[], fingerTipIdx: number, fingerPipIdx: number) => {
    const wrist = landmarks[0];
    const tip = landmarks[fingerTipIdx];
    const pip = landmarks[fingerPipIdx];
    return Math.hypot(tip.x - wrist.x, tip.y - wrist.y) > Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
  };

  const determineShapeFromGesture = (landmarks: NormalizedLandmark[]): ParticleShape | undefined => {
    const thumbOpen = isFingerExtended(landmarks, 4, 2);
    const indexOpen = isFingerExtended(landmarks, 8, 6);
    const middleOpen = isFingerExtended(landmarks, 12, 10);
    const ringOpen = isFingerExtended(landmarks, 16, 14);
    const pinkyOpen = isFingerExtended(landmarks, 20, 18);

    const count = [thumbOpen, indexOpen, middleOpen, ringOpen, pinkyOpen].filter(Boolean).length;
    
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const pinchDist = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
    const isPinch = pinchDist < 0.05;

    const isShaka = thumbOpen && pinkyOpen && !indexOpen && !middleOpen && !ringOpen;
    const isRock = indexOpen && pinkyOpen && !middleOpen && !ringOpen;
    const isSpiderman = thumbOpen && indexOpen && pinkyOpen && !middleOpen && !ringOpen;
    const isPeace = indexOpen && middleOpen && !ringOpen && !pinkyOpen;

    if (isPinch && middleOpen && ringOpen && pinkyOpen) return ParticleShape.Galaxy; 
    if (isShaka) return ParticleShape.Helix;
    if (isSpiderman || isRock) return ParticleShape.Cube; 
    
    if (count === 0) return ParticleShape.Heart; 
    if (count === 1) return ParticleShape.Firework; 
    if (isPeace) return ParticleShape.Flower; 
    if (count === 3) return ParticleShape.Saturn;
    if (count === 4) return ParticleShape.Meditate;
    if (count === 5) return ParticleShape.Sphere; 
    
    return undefined;
  };

  const predictWebcam = () => {
    if (!isMountedRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;

    if (video && video.readyState >= 2) {
        if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        if (landmarker && video.currentTime !== lastVideoTime.current) {
            lastVideoTime.current = video.currentTime;
            
            try {
                const startTimeMs = performance.now();
                const results = landmarker.detectForVideo(video, startTimeMs);

                const ctx = canvas?.getContext('2d');
                if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (results.landmarks && results.landmarks.length > 0) {
                    const handedness = results.handedness; 
                    
                    if (!primaryHandLabel.current && handedness.length > 0) {
                        primaryHandLabel.current = handedness[0][0].categoryName; 
                    }

                    let primaryLandmarks: NormalizedLandmark[] | null = null;
                    let secondaryLandmarks: NormalizedLandmark[] | null = null;

                    for (let i = 0; i < results.landmarks.length; i++) {
                        const label = handedness[i][0].categoryName;
                        if (label === primaryHandLabel.current) {
                            primaryLandmarks = results.landmarks[i];
                        } else {
                            secondaryLandmarks = results.landmarks[i];
                        }
                        
                        if (ctx && canvas) {
                            const isPrimary = label === primaryHandLabel.current;
                            drawHand(results.landmarks[i], ctx, canvas.width, canvas.height, isPrimary ? '#34d399' : '#a78bfa');
                        }
                    }

                    if (primaryLandmarks) {
                        let totalX = 0, totalY = 0;
                        primaryLandmarks.forEach(lm => { totalX += lm.x; totalY += lm.y; });
                        const centerX = 1 - (totalX / primaryLandmarks.length);
                        const centerY = totalY / primaryLandmarks.length;

                        const wrist = primaryLandmarks[0];
                        const tips = [4, 8, 12, 16, 20];
                        let totalDist = 0;
                        tips.forEach(idx => {
                          const t = primaryLandmarks[idx];
                          totalDist += Math.hypot(t.x - wrist.x, t.y - wrist.y);
                        });
                        const avgDist = totalDist / 5;
                        const spread = Math.min(Math.max((avgDist - 0.1) * 6, 0.5), 3.0);

                        targetState.current = {
                            ...targetState.current,
                            centerX,
                            centerY,
                            spread,
                            isActive: true,
                        };
                    } 

                    let detectedGesture: ParticleShape | undefined = undefined;
                    if (secondaryLandmarks) {
                        detectedGesture = determineShapeFromGesture(secondaryLandmarks);
                        
                        let secX = 0, secY = 0;
                        secondaryLandmarks.forEach(lm => { secX += lm.x; secY += lm.y; });
                        const sX = 1 - (secX / secondaryLandmarks.length);
                        const sY = secY / secondaryLandmarks.length;

                        const rotY = (sX - 0.5) * 4; 
                        const rotX = (sY - 0.5) * 4;

                        targetState.current = {
                            ...targetState.current,
                            rotationX: rotX,
                            rotationY: rotY
                        };
                    }

                    if (detectedGesture !== undefined && detectedGesture === lastDetectedGesture.current) {
                        gestureHoldCounter.current += 1;
                        if (gestureHoldCounter.current > GESTURE_THRESHOLD) {
                             currentStableGesture.current = detectedGesture;
                        }
                    } else {
                        gestureHoldCounter.current = 0;
                        lastDetectedGesture.current = detectedGesture;
                    }

                    targetState.current.detectedShape = currentStableGesture.current;
                    targetState.current.numHands = results.landmarks.length;

                } else {
                    targetState.current = { ...targetState.current, isActive: false, numHands: 0 };
                    gestureHoldCounter.current = 0;
                    lastDetectedGesture.current = undefined;
                }
            } catch (e) {
                console.warn("Detection error:", e);
            }
        }
    }

    // High interpolation factor for fast tracking
    const factor = 0.4; 
    smoothedState.current.centerX = lerp(smoothedState.current.centerX, targetState.current.centerX, factor);
    smoothedState.current.centerY = lerp(smoothedState.current.centerY, targetState.current.centerY, factor);
    smoothedState.current.spread = lerp(smoothedState.current.spread, targetState.current.spread, factor);
    smoothedState.current.rotationX = lerp(smoothedState.current.rotationX, targetState.current.rotationX, factor);
    smoothedState.current.rotationY = lerp(smoothedState.current.rotationY, targetState.current.rotationY, factor);
    
    smoothedState.current.isActive = targetState.current.isActive;
    smoothedState.current.numHands = targetState.current.numHands;
    smoothedState.current.detectedShape = targetState.current.detectedShape;

    // Use Ref to access latest callback from parent
    if (onHandUpdateRef.current) {
        onHandUpdateRef.current({ ...smoothedState.current });
    }
    
    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  if (error) {
    return (
      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 p-4 text-rose-200 bg-rose-900/80 rounded-xl z-50 text-sm border border-rose-500/50 backdrop-blur-md shadow-lg">
        ⚠️ {error}
      </div>
    );
  }

  return (
    <div className={`absolute bottom-6 right-6 z-40 rounded-xl overflow-hidden border border-white/10 transition-all duration-500 bg-[#0a0a0a]/80 backdrop-blur-md shadow-2xl ${showDebug ? 'opacity-100 pointer-events-auto translate-y-0' : 'opacity-0 pointer-events-none translate-y-4'}`}>
      <div className="relative w-40 h-28">
        {isModelLoading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80">
                <span className="text-[9px] text-white/50 animate-pulse tracking-widest uppercase">Initializing</span>
            </div>
        )}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover transform -scale-x-100 opacity-60"
        />
        <canvas 
          ref={canvasRef}
          className="absolute inset-0 w-full h-full object-cover transform -scale-x-100"
        />
        <div className="absolute bottom-2 left-3 right-3 flex justify-between items-center text-[8px] text-white/40 font-mono tracking-wider">
            <span>{primaryHandLabel.current ? `${primaryHandLabel.current.toUpperCase()}` : 'SCAN'}</span>
            <div className="flex gap-1">
                <div className={`w-1.5 h-1.5 rounded-full ${primaryHandLabel.current ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></div>
            </div>
        </div>
      </div>
    </div>
  );
};