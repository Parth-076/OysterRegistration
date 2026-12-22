import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Three.js animated dotted wave background ported from OysterReg.
 */
export default function DottedSurface({ className = '', style }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const SEPARATION = 150;
    const AMOUNTX = 40;
    const AMOUNTY = 60;

    // Brand gradient stops: orange #f5a623 -> coral #f0603a -> hot pink #e91e8c
    const gradientStops = [
      { r: 245, g: 166, b: 35 },
      { r: 240, g: 96, b: 58 },
      { r: 233, g: 30, b: 140 },
    ];

    function gradientColor(t) {
      if (t < 0.5) {
        const s = t / 0.5;
        return {
          r: gradientStops[0].r + (gradientStops[1].r - gradientStops[0].r) * s,
          g: gradientStops[0].g + (gradientStops[1].g - gradientStops[0].g) * s,
          b: gradientStops[0].b + (gradientStops[1].b - gradientStops[0].b) * s,
        };
      }
      const s = (t - 0.5) / 0.5;
      return {
        r: gradientStops[1].r + (gradientStops[2].r - gradientStops[1].r) * s,
        g: gradientStops[1].g + (gradientStops[2].g - gradientStops[1].g) * s,
        b: gradientStops[1].b + (gradientStops[2].b - gradientStops[1].b) * s,
      };
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0c0c0e, 2000, 10000);

    const camera = new THREE.PerspectiveCamera(60, width / height, 1, 10000);
    camera.position.set(0, 355, 1220);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);

    container.appendChild(renderer.domElement);

    const geometry = new THREE.BufferGeometry();
    const totalParticles = AMOUNTX * AMOUNTY;
    const positions = new Float32Array(totalParticles * 3);
    const colors = new Float32Array(totalParticles * 3);

    let i = 0;
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        positions[i * 3] = ix * SEPARATION - (AMOUNTX * SEPARATION) / 2;
        positions[i * 3 + 1] = 0;
        positions[i * 3 + 2] = iy * SEPARATION - (AMOUNTY * SEPARATION) / 2;

        const t = ix / (AMOUNTX - 1);
        const col = gradientColor(t);
        colors[i * 3] = col.r / 255;
        colors[i * 3 + 1] = col.g / 255;
        colors[i * 3 + 2] = col.b / 255;
        i++;
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 7,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    let count = 0;
    let animationId = 0;

    const animate = () => {
      animationId = requestAnimationFrame(animate);

      const positionAttribute = geometry.attributes.position;
      const posArr = positionAttribute.array;

      let idx = 0;
      for (let ix = 0; ix < AMOUNTX; ix++) {
        for (let iy = 0; iy < AMOUNTY; iy++) {
          posArr[idx * 3 + 1] =
            Math.sin((ix + count) * 0.3) * 50 + Math.sin((iy + count) * 0.5) * 50;
          idx++;
        }
      }

      positionAttribute.needsUpdate = true;
      renderer.render(scene, camera);
      count += 0.1;
    };

    const handleResize = () => {
      const nextW = container.clientWidth || window.innerWidth;
      const nextH = container.clientHeight || window.innerHeight;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };

    window.addEventListener('resize', handleResize);
    animate();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationId);

      scene.traverse((object) => {
        if (object instanceof THREE.Points) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) {
            object.material.forEach((m) => m.dispose());
          } else {
            object.material.dispose();
          }
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none absolute inset-0 z-0 ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}
