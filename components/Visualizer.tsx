import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { COLORS, VISUAL_CONFIG } from '../constants';

interface Props {
  tension: number;
}

const Visualizer: React.FC<Props> = ({ tension }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const tensionRef = useRef(tension);
  
  useEffect(() => {
      tensionRef.current = tension;
  }, [tension]);

  useEffect(() => {
    if (!mountRef.current) return;
    const mountNode = mountRef.current;

    // Clean up existing children to prevent duplicates
    while (mountNode.firstChild) {
      if (mountNode.lastChild) {
          mountNode.removeChild(mountNode.lastChild);
      }
    }

    // 1. Scene Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLORS.background);
    // Soft fog to blend particles at distance
    scene.fog = new THREE.FogExp2(COLORS.background, 0.015);

    const width = mountNode.clientWidth;
    const height = mountNode.clientHeight;

    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 100);
    camera.position.z = 25;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountNode.appendChild(renderer.domElement);

    // 2. Particle System Setup
    const count = VISUAL_CONFIG.particleCount;
    const geometry = new THREE.SphereGeometry(0.25, 12, 12);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    
    // We store "Home" positions for the Perfect Sphere
    // And "Drift" vectors for the Cloud
    const particleData: {
      spherePos: THREE.Vector3;
      cloudOffset: THREE.Vector3;
      color: THREE.Color;
      speed: number;
      phase: number;
    }[] = [];

    const colorPalette = COLORS.palette.map(c => new THREE.Color(c));
    const dummy = new THREE.Object3D();

    // Fibonacci Sphere Distribution for "Perfect Sphere" (Tense State)
    const phi = Math.PI * (3 - Math.sqrt(5)); // Golden angle

    for (let i = 0; i < count; i++) {
      // Calculate point on a sphere surface (Perfect Order)
      const y = 1 - (i / (count - 1)) * 2; // y goes from 1 to -1
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;
      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      const spherePos = new THREE.Vector3(x, y, z).multiplyScalar(VISUAL_CONFIG.sphereRadius);
      
      // Calculate random offsets for the "Cloud" (Chaos/Relaxed State)
      // Large spread
      const cloudOffset = new THREE.Vector3(
        (Math.random() - 0.5) * VISUAL_CONFIG.cloudRadius * 2,
        (Math.random() - 0.5) * VISUAL_CONFIG.cloudRadius * 2,
        (Math.random() - 0.5) * VISUAL_CONFIG.cloudRadius * 1.5
      );

      const col = colorPalette[i % colorPalette.length];
      
      particleData.push({
        spherePos,
        cloudOffset,
        color: col,
        speed: 0.2 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2
      });

      // Set initial color
      mesh.setColorAt(i, col);
    }
    
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);

    let animationId = 0;
    let smoothedTension = 0;
    let time = 0;

    // 3. Animation Loop
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      time += 0.01;

      // Smooth interpolation for tension
      const targetTension = tensionRef.current;
      smoothedTension += (targetTension - smoothedTension) * 0.03; // Slower smoothing
      const t = smoothedTension;

      for (let i = 0; i < count; i++) {
        const p = particleData[i];
        
        // --- State 1: Relaxed (Cloud) ---
        // Base position is the random cloud offset
        // Add gentle sine wave drifting (breathing motion)
        const driftX = Math.sin(time * p.speed + p.phase) * 2;
        const driftY = Math.cos(time * p.speed * 0.7 + p.phase) * 1.5;
        const driftZ = Math.sin(time * p.speed * 0.3 + p.phase) * 2;

        const relaxedX = p.cloudOffset.x + driftX;
        const relaxedY = p.cloudOffset.y + driftY;
        const relaxedZ = p.cloudOffset.z + driftZ;

        // --- State 2: Tensed (Solid Sphere) ---
        // Positions locked to the perfect sphere coordinates
        // Maybe slight vibration
        const vibration = (t > 0.8) ? (Math.random() - 0.5) * 0.2 : 0;
        
        const tenseX = p.spherePos.x + vibration;
        const tenseY = p.spherePos.y + vibration;
        const tenseZ = p.spherePos.z + vibration;

        // --- Interpolation ---
        // Lerp between Cloud (0) and Sphere (1)
        dummy.position.set(
          relaxedX * (1 - t) + tenseX * t,
          relaxedY * (1 - t) + tenseY * t,
          relaxedZ * (1 - t) + tenseZ * t
        );

        // Rotation:
        // Relaxed: Slow, random rotation of individual particles (handled by drift mostly)
        // Tense: The whole sphere might rotate slowly together?
        // Let's just scale particles.
        // Relaxed = slightly varying sizes. Tense = Uniform sizes (Order).
        const relaxScale = 1.0 + Math.sin(time * 2 + i) * 0.3;
        const tenseScale = 1.0;
        const currentScale = relaxScale * (1 - t) + tenseScale * t;
        
        dummy.scale.set(currentScale, currentScale, currentScale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;

      // Global Scene Rotation
      // Rotate the whole particle system slowly
      mesh.rotation.y = time * 0.05;

      // Background Color
      // Shift from Morandi Beige to a slightly darker/warmer tone
      const baseColor = new THREE.Color(COLORS.background);
      const tenseColor = new THREE.Color(0xd6cfc7).multiplyScalar(0.8); // Darker warm grey
      const finalColor = baseColor.lerp(tenseColor, t);
      scene.background = finalColor;
      (scene.fog as THREE.FogExp2).color.copy(finalColor);

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!mountNode) return;
      const width = mountNode.clientWidth;
      const height = mountNode.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationId);
      // Use the captured mountNode variable for cleanup
      if (mountNode && renderer.domElement && mountNode.contains(renderer.domElement)) {
        mountNode.removeChild(renderer.domElement);
      }
      renderer.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, []); 

  return <div ref={mountRef} className="absolute inset-0 z-0 pointer-events-none" />;
};

export default Visualizer;