import React, { useRef, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Camera, Heart, Sprout, Globe, User, Sparkles, Box, Dna, Cuboid, Zap, Triangle, CircleDashed, Tornado, Waves, Upload, Lock, Unlock, Image as ImageIcon, Smartphone, RotateCw, Eye, EyeOff } from 'lucide-react';
import * as THREE from 'three';

import { WebcamInput } from './components/WebcamInput';
import { Particles } from './components/Particles';
import { HandInteraction, ParticleShape } from './types';

function App() {
  const handInteractionRef = useRef<HandInteraction>({ 
    centerX: 0.5, centerY: 0.5, spread: 1, rotationX: 0, rotationY: 0, isActive: false, numHands: 0 
  });
  
  const [shape, setShape] = useState<ParticleShape>(ParticleShape.Sphere);
  const [color, setColor] = useState('#60a5fa');
  const [showCamera, setShowCamera] = useState(true);
  
  const [isLocked, setIsLocked] = useState(false);
  const [customPoints, setCustomPoints] = useState<THREE.Vector3[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Orientation Check
  const [isLandscape, setIsLandscape] = useState(true);

  useEffect(() => {
    const checkOrientation = () => {
      const isPortrait = window.matchMedia('(orientation: portrait)').matches;
      setIsLandscape(!isPortrait);
    };
    
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const handleHandUpdate = (data: HandInteraction) => {
    handInteractionRef.current = data;
    // Only change shape via gesture if NOT locked
    if (!isLocked && data.detectedShape && data.detectedShape !== shape) {
       setShape(data.detectedShape);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const maxSize = 100;
        let w = img.width;
        let h = img.height;
        if (w > h) {
           if (w > maxSize) { h *= maxSize / w; w = maxSize; }
        } else {
           if (h > maxSize) { w *= maxSize / h; h = maxSize; }
        }
        
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        
        const imageData = ctx.getImageData(0, 0, w, h);
        const points: THREE.Vector3[] = [];
        
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                const a = imageData.data[i+3];
                const brightness = (imageData.data[i] + imageData.data[i+1] + imageData.data[i+2]) / 3;
                
                if (a > 128 && brightness > 50) {
                    const pX = (x / w - 0.5) * 10;
                    const pY = -(y / h - 0.5) * 10;
                    points.push(new THREE.Vector3(pX, pY, 0));
                }
            }
        }
        
        if (points.length > 0) {
            setCustomPoints(points);
            setShape(ParticleShape.Custom);
            setIsLocked(true);
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const templates = [
    { id: ParticleShape.Sphere, icon: Box, label: 'Sphere' },
    { id: ParticleShape.Heart, icon: Heart, label: 'Heart' },
    { id: ParticleShape.Flower, icon: Sprout, label: 'Flower' },
    { id: ParticleShape.Saturn, icon: Globe, label: 'Saturn' },
    { id: ParticleShape.Meditate, icon: User, label: 'Entity' },
    { id: ParticleShape.Firework, icon: Sparkles, label: 'Spark' },
    { id: ParticleShape.Helix, icon: Dna, label: 'Helix' },
    { id: ParticleShape.Cube, icon: Cuboid, label: 'Cube' },
    { id: ParticleShape.Galaxy, icon: Zap, label: 'Galaxy' },
    { id: ParticleShape.Torus, icon: CircleDashed, label: 'Torus' },
    { id: ParticleShape.Pyramid, icon: Triangle, label: 'Pyramid' },
    { id: ParticleShape.Vortex, icon: Tornado, label: 'Vortex' },
    { id: ParticleShape.Wave, icon: Waves, label: 'Wave' },
  ];

  const colorPresets = [
    { name: 'Sky', value: '#60a5fa', start: '#93c5fd', end: '#3b82f6' },
    { name: 'Rose', value: '#f43f5e', start: '#fda4af', end: '#e11d48' },
    { name: 'Lime', value: '#84cc16', start: '#bef264', end: '#65a30d' },
    { name: 'Amber', value: '#fbbf24', start: '#fcd34d', end: '#d97706' },
    { name: 'Neon', value: '#d946ef', start: '#f0abfc', end: '#c026d3' },
    { name: 'Cyan', value: '#06b6d4', start: '#67e8f9', end: '#0891b2' },
  ];

  if (!isLandscape) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050505] text-white p-8 text-center">
        <div className="relative mb-10 p-6 rounded-full bg-blue-500/10 border border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.15)]">
            <Smartphone className="w-12 h-12 text-blue-400" />
            <RotateCw className="absolute -right-1 -bottom-1 w-8 h-8 text-purple-400 animate-spin" style={{ animationDuration: '4s' }} />
        </div>
        <h2 className="text-3xl font-bold mb-4 tracking-tighter bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400">
            Orientation Locked
        </h2>
        <p className="text-white/40 max-w-xs text-sm leading-relaxed tracking-wide">
          Please rotate your device to landscape mode to initiate the experience.
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#050505] text-white font-sans overflow-hidden select-none">
      
      {/* 3D Scene */}
      <div className="absolute inset-0 z-0">
        <Canvas 
          camera={{ position: [0, 0, 18], fov: 45 }} 
          dpr={[1, 2]}
          gl={{ antialias: false, alpha: false, toneMapping: THREE.NoToneMapping }}
        >
          {/* @ts-ignore */}
          <color attach="background" args={['#020202']} />
          <Particles 
            count={5000} 
            handDataRef={handInteractionRef} 
            shape={shape} 
            color={color}
            customPoints={customPoints}
          />
        </Canvas>
      </div>

      {/* Logic Layer */}
      <WebcamInput onHandUpdate={handleHandUpdate} showDebug={showCamera} />

      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        accept="image/*" 
        onChange={handleImageUpload} 
      />

      {/* UI Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
        
        {/* Header - Made smaller */}
        <header className="flex justify-between items-start pointer-events-auto">
            <div className="flex flex-col gap-1">
                <h1 className="text-2xl md:text-3xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-200 to-purple-200 drop-shadow-[0_0_15px_rgba(255,255,255,0.2)]">
                    EtherFlow
                </h1>
                <div className="flex items-center gap-2">
                     <div className="relative flex h-1.5 w-1.5">
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${handInteractionRef.current.isActive ? 'bg-emerald-400' : 'bg-rose-500'}`}></span>
                        <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${handInteractionRef.current.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                     </div>
                     <span className="text-[9px] uppercase tracking-[0.2em] text-white/40 font-semibold">
                        {handInteractionRef.current.isActive ? 'Online' : 'Searching'}
                     </span>
                </div>
            </div>

            <div className="flex gap-2">
                <button 
                    onClick={() => setIsLocked(!isLocked)}
                    className={`group relative p-2 rounded-full backdrop-blur-md border transition-all duration-300 ${isLocked ? 'bg-rose-500/10 border-rose-500/50 text-rose-300' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'}`}
                >
                    <div className={`absolute inset-0 rounded-full blur-md transition-opacity duration-300 ${isLocked ? 'bg-rose-500/20 opacity-100' : 'bg-white/10 opacity-0 group-hover:opacity-50'}`} />
                    {isLocked ? <Lock size={16} className="relative z-10" /> : <Unlock size={16} className="relative z-10" />}
                </button>
                <button 
                    onClick={() => setShowCamera(!showCamera)}
                    className={`group relative p-2 rounded-full backdrop-blur-md border transition-all duration-300 ${showCamera ? 'bg-blue-500/10 border-blue-500/50 text-blue-300' : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white'}`}
                >
                    <div className={`absolute inset-0 rounded-full blur-md transition-opacity duration-300 ${showCamera ? 'bg-blue-500/20 opacity-100' : 'bg-white/10 opacity-0 group-hover:opacity-50'}`} />
                    {showCamera ? <Eye size={16} className="relative z-10" /> : <EyeOff size={16} className="relative z-10" />}
                </button>
            </div>
        </header>

        {/* Bottom Control Dock - Compact */}
        <div className="pointer-events-auto w-full max-w-2xl mx-auto">
            <div className="bg-[#0a0a0a]/50 backdrop-blur-xl border border-white/5 rounded-2xl p-3 shadow-2xl hover:bg-[#0a0a0a]/60 transition-all duration-500">
                
                {/* Upper Deck: Colors & Status */}
                <div className="flex flex-row items-center justify-between gap-4 mb-3 px-1">
                    
                    {/* Color Palette */}
                    <div className="flex items-center gap-2">
                        <div className="flex gap-2 bg-black/20 p-1.5 rounded-full border border-white/5">
                            {colorPresets.map(c => (
                            <button 
                                key={c.name}
                                onClick={() => setColor(c.value)}
                                className={`relative w-4 h-4 rounded-full transition-all duration-300 ${color === c.value ? 'scale-110' : 'hover:scale-110 opacity-70 hover:opacity-100'}`}
                                title={c.name}
                            >
                                <div className="absolute inset-0 rounded-full" style={{ backgroundImage: `linear-gradient(to top right, ${c.start}, ${c.end})` }} />
                                {color === c.value && (
                                    <div className="absolute inset-0 rounded-full ring-1 ring-white ring-offset-1 ring-offset-black/50" />
                                )}
                            </button>
                            ))}
                            
                            <div className="relative w-px h-4 bg-white/10 mx-0.5" />
                            
                            <div className="relative group w-4 h-4 rounded-full border border-white/20 bg-gradient-to-br from-white/10 to-transparent hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors">
                                <span className="text-white/60 text-[8px]">+</span>
                                <input 
                                type="color" 
                                value={color}
                                onChange={(e) => setColor(e.target.value)}
                                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Active State Display */}
                    <div className="flex items-center gap-3 bg-black/20 px-3 py-1.5 rounded-full border border-white/5">
                        {isLocked && (
                            <div className="flex items-center gap-1.5">
                                <Lock size={10} className="text-rose-400" />
                                <span className="text-[9px] text-rose-300 font-bold uppercase tracking-widest">Lock</span>
                            </div>
                        )}
                        <div className="h-2.5 w-px bg-white/10"></div>
                        <span className="text-[9px] uppercase tracking-[0.2em] text-blue-200 font-bold">
                            {shape}
                        </span>
                    </div>
                </div>

                {/* Lower Deck: Shape Selector - Compact */}
                <div className="relative group/dock">
                    <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#0a0a0a]/80 to-transparent z-10 pointer-events-none rounded-l-lg" />
                    <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0a0a0a]/80 to-transparent z-10 pointer-events-none rounded-r-lg" />
                    
                    <div className="overflow-x-auto no-scrollbar">
                        <div className="flex gap-2 px-1 min-w-max">
                        
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className={`group/btn relative flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl w-14 h-14 transition-all duration-300 border ${
                                shape === ParticleShape.Custom 
                                ? 'bg-blue-500/10 border-blue-500/40 shadow-[0_0_15px_rgba(59,130,246,0.15)]' 
                                : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/20 hover:text-white'
                            }`}
                        >
                            <div className={`p-1.5 rounded-full transition-colors ${shape === ParticleShape.Custom ? 'bg-blue-500 text-white' : 'bg-white/5 group-hover/btn:bg-white/10'}`}>
                                {shape === ParticleShape.Custom ? <ImageIcon size={14} /> : <Upload size={14} />}
                            </div>
                            <span className="text-[8px] font-medium tracking-wide uppercase">Custom</span>
                        </button>

                        <div className="w-px bg-white/10 mx-0.5 my-2"></div>

                        {templates.map((t) => (
                            <button
                            key={t.id}
                            onClick={() => setShape(t.id)}
                            className={`group/btn relative flex flex-col items-center justify-center gap-1.5 p-2 rounded-xl w-14 h-14 transition-all duration-300 border ${
                                shape === t.id 
                                ? 'bg-white/10 border-white/30 text-white shadow-[0_0_15px_rgba(255,255,255,0.05)] scale-105' 
                                : 'bg-transparent border-transparent text-white/40 hover:bg-white/5 hover:border-white/10 hover:text-white'
                            }`}
                            >
                            <t.icon size={16} strokeWidth={1.5} className={`transition-transform duration-300 ${shape === t.id ? 'scale-110' : 'group-hover/btn:scale-110'}`} />
                            <span className="text-[8px] font-medium tracking-wide">{t.label}</span>
                            </button>
                        ))}
                        </div>
                    </div>
                </div>
                
            </div>
        </div>

      </div>

    </div>
  );
}

export default App;