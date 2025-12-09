
export interface HandPosition {
  x: number;
  y: number;
  z: number;
  isActive: boolean;
}

export interface HandInteraction {
  centerX: number;
  centerY: number;
  spread: number; // Scale factor based on hand openness
  rotationX: number; // Controlled by secondary hand Y
  rotationY: number; // Controlled by secondary hand X
  isActive: boolean;
  numHands: number;
  detectedShape?: ParticleShape;
}

export enum ParticleShape {
  Sphere = 'SPHERE',
  Heart = 'HEART',
  Flower = 'FLOWER',
  Saturn = 'SATURN',
  Meditate = 'MEDITATE',
  Firework = 'FIREWORK',
  Helix = 'HELIX',
  Cube = 'CUBE',
  Galaxy = 'GALAXY',
  Torus = 'TORUS',
  Pyramid = 'PYRAMID',
  Vortex = 'VORTEX',
  Wave = 'WAVE',
  Custom = 'CUSTOM'
}

export interface AppState {
  shape: ParticleShape;
  colorTheme: string;
}
