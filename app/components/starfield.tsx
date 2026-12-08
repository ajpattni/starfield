'use client';

import {useEffect, useRef} from 'react';
import styles from './starfield.module.css';

type Star = {
  x: number;
  y: number;
  z: number;
  radius: number;
  alpha: number;
  twinkleOffset: number;
  twinkleVelocity: number;
  drift: number;
};

type Pointer = {x: number; y: number};

/**
 * Lightweight knobs to tune the scene without touching animation logic.
 */
export const STARFIELD_CONFIG = {
  density: 0.00009, // stars per pixel
  minStars: 120,
  maxStars: 320,
  baseSpeed: 0.06,
  depthLayers: 3,
  twinkleAmount: 0.35,
  twinkleSpeed: 0.0025,
  parallaxStrength: 18,
};

const TWO_PI = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pickStarCount(width: number, height: number): number {
  const count = Math.round(width * height * STARFIELD_CONFIG.density);
  return clamp(count, STARFIELD_CONFIG.minStars, STARFIELD_CONFIG.maxStars);
}

function createStars(width: number, height: number, count: number): Star[] {
  return Array.from({length: count}, () => {
    const depth = 1 + Math.floor(Math.random() * STARFIELD_CONFIG.depthLayers);
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      z: depth,
      radius: 0.45 + Math.random() * 1.1,
      alpha: 0.35 + Math.random() * 0.55,
      twinkleOffset: Math.random() * Math.PI * 4,
      twinkleVelocity: 0.6 + Math.random() * 0.9,
      drift: (Math.random() - 0.5) * 0.02,
    };
  });
}

export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext('2d', {alpha: true});
    if (!context) {
      return;
    }

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let animationFrame = 0;
    let time = 0;
    let last = performance.now();
    const pointerTarget: Pointer = {x: 0, y: 0};
    const pointerCurrent: Pointer = {x: 0, y: 0};

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = createStars(width, height, pickStarCount(width, height));
    };

    const onPointerMove = (event: PointerEvent) => {
      pointerTarget.x = (event.clientX / width - 0.5) * 2;
      pointerTarget.y = (event.clientY / height - 0.5) * 2;
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    const animate = (now: number) => {
      const delta = Math.min((now - last) / 16.6667, 3);
      last = now;
      time += delta;

      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.05;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.05;

      context.clearRect(0, 0, width, height);

      for (let index = 0; index < stars.length; index += 1) {
        const star = stars[index];
        const depthFactor = star.z / STARFIELD_CONFIG.depthLayers;
        const speed = STARFIELD_CONFIG.baseSpeed * depthFactor;

        star.y += speed * delta;
        star.x += star.drift * delta;

        if (star.y > height + 2) {
          star.y = -2;
          star.x = Math.random() * width;
        }
        if (star.x < -2) {
          star.x = width + 2;
        } else if (star.x > width + 2) {
          star.x = -2;
        }

        const twinkle =
          1 -
          STARFIELD_CONFIG.twinkleAmount +
          Math.sin(time * STARFIELD_CONFIG.twinkleSpeed * star.twinkleVelocity + star.twinkleOffset) *
            STARFIELD_CONFIG.twinkleAmount;
        const alpha = clamp(star.alpha * twinkle, 0.08, 1);
        const parallaxShiftX = pointerCurrent.x * STARFIELD_CONFIG.parallaxStrength * depthFactor;
        const parallaxShiftY = pointerCurrent.y * STARFIELD_CONFIG.parallaxStrength * depthFactor;

        context.beginPath();
        context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        context.arc(star.x + parallaxShiftX, star.y + parallaxShiftY, star.radius * (0.6 + depthFactor), 0, TWO_PI);
        context.fill();
      }

      animationFrame = window.requestAnimationFrame(animate);
    };

    resize();
    animationFrame = window.requestAnimationFrame(animate);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, {passive: true});
    window.addEventListener('pointerleave', onPointerLeave);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className={styles.starfieldRoot} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.starfieldCanvas}/>
    </div>
  );
}
