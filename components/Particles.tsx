import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { HandInteraction, ParticleShape } from '../types';

// Fix for R3F elements in JSX
declare global {
  namespace JSX {
    interface IntrinsicElements {
      instancedMesh: any;
      sphereGeometry: any;
      meshBasicMaterial: any;
    }
  }
}

interface ParticlesProps {
  count: number;
  handDataRef: React.MutableRefObject<HandInteraction>;
  shape: ParticleShape;
  color: string;
  customPoints?: THREE.Vector3[];
}

// Shape Generators
const getPositionsForShape = (shape: ParticleShape, count: number, customPoints?: THREE.Vector3[]): THREE.Vector3[] => {
  const positions: THREE.Vector3[] = [];
  
  // Handling Custom Shape
  if (shape === ParticleShape.Custom && customPoints && customPoints.length > 0) {
      // Loop through custom points, cycling if count > points
      for (let i = 0; i < count; i++) {
          const p = customPoints[i % customPoints.length].clone();
          // Add slight jitter to avoid stacking perfectly on top
          p.x += (Math.random() - 0.5) * 0.1;
          p.y += (Math.random() - 0.5) * 0.1;
          p.z += (Math.random() - 0.5) * 0.1;
          positions.push(p);
      }
      return positions;
  }

  for (let i = 0; i < count; i++) {
    const p = new THREE.Vector3();
    const t = Math.random() * Math.PI * 2;
    
    switch (shape) {
      case ParticleShape.Heart: {
        const phi = Math.random() * Math.PI * 2;
        const x = 16 * Math.pow(Math.sin(phi), 3);
        const y = 13 * Math.cos(phi) - 5 * Math.cos(2*phi) - 2 * Math.cos(3*phi) - Math.cos(4*phi);
        p.set(x * 0.5, y * 0.5, (Math.random() - 0.5) * 10);
        p.multiplyScalar(0.2);
        break;
      }
      
      case ParticleShape.Saturn: {
        if (Math.random() > 0.4) {
          const radius = 3;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          p.set(
            radius * Math.sin(phi) * Math.cos(theta),
            radius * Math.sin(phi) * Math.sin(theta),
            radius * Math.cos(phi)
          );
        } else {
          const angle = Math.random() * Math.PI * 2;
          const dist = 4.5 + Math.random() * 2.5;
          p.set(Math.cos(angle) * dist, (Math.random() - 0.5) * 0.2, Math.sin(angle) * dist);
          p.applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.4);
        }
        break;
      }

      case ParticleShape.Flower: {
        const k = 5; 
        const r = Math.cos(k * t) * 5 + 2; 
        const depth = Math.sin(k * t) * 2; 
        p.set(r * Math.cos(t), r * Math.sin(t), depth * (Math.random() - 0.5));
        p.multiplyScalar(Math.random() * 0.5 + 0.5); 
        break;
      }
      
      case ParticleShape.Meditate: {
        const rnd = Math.random();
        if (rnd < 0.3) {
           const r = 3 * Math.sqrt(Math.random());
           const th = Math.random() * Math.PI;
           p.set(r * Math.cos(th), -2 + Math.random(), r * Math.sin(th));
        } else if (rnd < 0.7) {
           const r = 2 * Math.random();
           const th = Math.random() * Math.PI * 2;
           const h = Math.random() * 3 - 1;
           p.set(r * Math.cos(th) * 0.8, h, r * Math.sin(th) * 0.8);
        } else {
           const r = 1.2 * Math.random();
           const th = Math.random() * Math.PI * 2;
           const ph = Math.acos(2 * Math.random() - 1);
           p.set(
             r * Math.sin(ph) * Math.cos(th),
             2.5 + r * Math.sin(ph) * Math.sin(th),
             r * Math.cos(ph)
           );
        }
        break;
      }

      case ParticleShape.Firework: {
        const r = Math.pow(Math.random(), 0.3) * 8; 
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        p.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi)
        );
        break;
      }

      case ParticleShape.Helix: {
        const h = (Math.random() - 0.5) * 10;
        const radius = 2.5;
        const angle = h * 2 + (Math.random() > 0.5 ? 0 : Math.PI); // Two strands
        const thickness = (Math.random() - 0.5) * 0.5;
        p.set(
          (radius + thickness) * Math.cos(angle),
          h,
          (radius + thickness) * Math.sin(angle)
        );
        break;
      }

      case ParticleShape.Cube: {
        const size = 5;
        p.set(
          (Math.random() - 0.5) * size,
          (Math.random() - 0.5) * size,
          (Math.random() - 0.5) * size
        );
        break;
      }

      case ParticleShape.Galaxy: {
        const arms = 3;
        const armIndex = Math.floor(Math.random() * arms);
        const spiralOffset = armIndex * ((Math.PI * 2) / arms);
        const r = Math.random() * 5 + 0.5; 
        const curve = r * 0.8; 
        const finalAngle = spiralOffset + curve + (Math.random() - 0.5) * 0.5; 
        const verticalScatter = (Math.random() - 0.5) * (1.5 - r * 0.1); 
        p.set(Math.cos(finalAngle) * r, verticalScatter, Math.sin(finalAngle) * r);
        break;
      }

      case ParticleShape.Torus: {
        const u = Math.random() * Math.PI * 2;
        const v = Math.random() * Math.PI * 2;
        const R = 4; // Major radius
        const tubeR = 1.2; // Minor radius
        p.set(
          (R + tubeR * Math.cos(v)) * Math.cos(u),
          (R + tubeR * Math.cos(v)) * Math.sin(u),
          tubeR * Math.sin(v)
        );
        p.applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 3);
        break;
      }

      case ParticleShape.Pyramid: {
        const h = 5;
        const y = (Math.random() - 0.5) * h; 
        const scale = (h/2 - y) / h; 
        const baseSize = 5;
        p.set(
            (Math.random() - 0.5) * baseSize * scale,
            y,
            (Math.random() - 0.5) * baseSize * scale
        );
        break;
      }

      case ParticleShape.Vortex: {
        const h = Math.random() * 8; // 0 to 8
        const radius = h * 0.6 + 0.5;
        const angle = h * 3 + Math.random();
        p.set(
            Math.cos(angle) * radius,
            h - 4, // Center vertically
            Math.sin(angle) * radius
        );
        break;
      }

      case ParticleShape.Wave: {
        const size = 8;
        const x = (Math.random() - 0.5) * size;
        const z = (Math.random() - 0.5) * size;
        const y = Math.sin(x * 0.8) + Math.cos(z * 0.8);
        p.set(x, y, z);
        break;
      }

      case ParticleShape.Sphere:
      default: {
        const r = 8 * Math.cbrt(Math.random());
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        p.set(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.sin(phi) * Math.sin(theta),
          r * Math.cos(phi)
        );
        break;
      }
    }
    positions.push(p);
  }
  return positions;
};

export const Particles: React.FC<ParticlesProps> = ({ count, handDataRef, shape, color, customPoints }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { viewport } = useThree();
  
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const baseColor = useMemo(() => new THREE.Color(), []);

  // Initialize particle state
  const particles = useMemo(() => {
    const data = [];
    // Initial load always Sphere to avoid issues before custom points load
    const initialPos = getPositionsForShape(ParticleShape.Sphere, count);
    for (let i = 0; i < count; i++) {
      data.push({
        home: initialPos[i].clone(),
        target: initialPos[i].clone(),
        current: initialPos[i].clone(),
        velocity: new THREE.Vector3(0, 0, 0),
        size: Math.random() * 0.5 + 0.5,
        mass: Math.random() * 0.5 + 0.5, 
        offset: Math.random() * 100,
        shade: Math.random() * 0.4 - 0.2 // Random shade offset
      });
    }
    return data;
  }, [count]);

  // Handle Shape Change
  useEffect(() => {
    const newPositions = getPositionsForShape(shape, count, customPoints);
    particles.forEach((p, i) => {
      // If we ran out of points for custom shape, fallback to center or loop (handled in getPositions)
      if (newPositions[i]) {
        p.home.copy(newPositions[i]);
      }
    });
  }, [shape, count, particles, customPoints]);

  // Handle Color Change with Depth
  useEffect(() => {
    if (meshRef.current) {
      baseColor.set(color);
      
      for (let i = 0; i < count; i++) {
        tempColor.copy(baseColor);
        // Add variation based on particle specific random shade
        const shade = particles[i].shade;
        tempColor.offsetHSL(0, 0, shade); // shift lightness
        meshRef.current.setColorAt(i, tempColor);
      }
      if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [color, count, tempColor, baseColor, particles]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    
    // Clamp delta to avoid explosion on tab switch
    const dt = Math.min(delta, 0.1);
    const time = state.clock.getElapsedTime();
    const hand = handDataRef.current;

    // Center of interaction (Primary Hand)
    const targetX = (hand.centerX - 0.5) * viewport.width * 1.5;
    const targetY = -(hand.centerY - 0.5) * viewport.height * 1.5;
    const centerVec = new THREE.Vector3(targetX, targetY, 0);

    // Scaling (Primary Hand)
    const scale = hand.isActive ? hand.spread : 1.0;

    particles.forEach((particle, i) => {
      // 1. Calculate Target
      const targetPos = particle.home.clone().multiplyScalar(scale).add(centerVec);
      
      // 2. Physics & Fluid Noise
      const force = new THREE.Vector3().subVectors(targetPos, particle.current);
      
      // Add curl-like noise for "Fluid Trail" effect
      const noiseFreq = 0.5;
      const noiseAmp = 0.2;
      force.x += Math.sin(time * 2 + particle.current.y * noiseFreq) * noiseAmp;
      force.y += Math.cos(time * 1.5 + particle.current.z * noiseFreq) * noiseAmp;
      force.z += Math.sin(time * 1.8 + particle.current.x * noiseFreq) * noiseAmp;

      const k = 2.0; 
      const d = 0.90; // Slightly more drag for better control

      force.multiplyScalar(k);
      
      // Add breathing motion
      force.add(new THREE.Vector3(
        Math.sin(time * 0.5 + particle.offset) * 0.5,
        Math.cos(time * 0.3 + particle.offset) * 0.5,
        Math.sin(time * 0.7 + particle.offset) * 0.5
      ));

      particle.velocity.add(force.multiplyScalar(dt));
      particle.velocity.multiplyScalar(d);
      particle.current.add(particle.velocity.clone().multiplyScalar(dt));

      // 4. Update Matrix & Velocity Stretch
      dummy.position.copy(particle.current);
      
      const speed = particle.velocity.length();
      
      // Stretch along velocity vector for "Trail" effect
      if (speed > 0.1) {
          const lookTarget = particle.current.clone().add(particle.velocity);
          dummy.lookAt(lookTarget);
          // Scale Z is the forward direction (velocity direction)
          const stretch = Math.min(1 + speed * 0.2, 3.0); // Cap stretch
          const thickness = Math.max(0.5, 1 - speed * 0.1); // Thinner when fast
          const s = particle.size;
          dummy.scale.set(s * thickness, s * thickness, s * stretch);
      } else {
          // Reset rotation and scale if slow
          dummy.rotation.set(0, 0, 0);
          const s = particle.size;
          dummy.scale.set(s, s, s);
      }

      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
    
    // Global Rotation driven by Secondary Hand
    const rotLerpFactor = 0.05;
    if (hand.isActive) {
        meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, hand.rotationX, rotLerpFactor);
        meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, hand.rotationY, rotLerpFactor);
    } else {
        meshRef.current.rotation.y += 0.001;
        meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, 0, 0.01);
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.08, 6, 6]} />
      <meshBasicMaterial 
        color={color}
        transparent
        opacity={0.8}
        blending={THREE.AdditiveBlending}
        depthWrite={false} 
      />
    </instancedMesh>
  );
};