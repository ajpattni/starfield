'use client';

import {useEffect, useRef} from 'react';
import styles from './starfield.module.css';

type Bloom = {
  x: number;
  y: number;
  /** 0 near (large/bright) → 1 far (small/dim, recessed) */
  depth: number;
  size: number;
  hueIndex: number;
  petals: number;
  rotation: number;
  spin: number;
  pulseOffset: number;
  pulseSpeed: number;
  alpha: number;
  driftX: number;
  driftY: number;
};

type Pointer = {x: number; y: number};

/** Soft Fernhollow-style palette: cyan, magenta, orange, pale green */
const BLOOM_COLORS: ReadonlyArray<Readonly<{r: number; g: number; b: number}>> = [
  {r: 72, g: 220, b: 255}, // cyan
  {r: 255, g: 72, b: 196}, // magenta
  {r: 255, g: 148, b: 64}, // orange
  {r: 164, g: 236, b: 148}, // pale green
  {r: 120, g: 190, b: 255}, // soft sky cyan
  {r: 255, g: 110, b: 160}, // rose magenta
];

export const STARFIELD_CONFIG = {
  density: 0.00042,
  minBlooms: 220,
  maxBlooms: 520,
  lowerFieldBias: 2.35,
  parallaxStrength: 28,
  pulseAmount: 0.18,
  baseDrift: 0.012,
};

const TWO_PI = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pickBloomCount(width: number, height: number): number {
  const count = Math.round(width * height * STARFIELD_CONFIG.density);
  return clamp(count, STARFIELD_CONFIG.minBlooms, STARFIELD_CONFIG.maxBlooms);
}

/** Bias blooms into the lower half with recession into the upper field. */
function biasedY(height: number): number {
  const t = Math.pow(Math.random(), 1 / STARFIELD_CONFIG.lowerFieldBias);
  // Cluster denser from mid → bottom; allow a sparse recessed fringe above mid.
  const lowerStart = height * 0.28;
  return lowerStart + t * (height - lowerStart) * 0.98;
}

function createBlooms(width: number, height: number, count: number): Bloom[] {
  return Array.from({length: count}, () => {
    const depth = Math.pow(Math.random(), 0.65);
    const nearness = 1 - depth;
    const baseSize = 6 + nearness * 34 + Math.random() * 10;
    return {
      x: Math.random() * width,
      y: biasedY(height),
      depth,
      size: baseSize,
      hueIndex: Math.floor(Math.random() * BLOOM_COLORS.length),
      petals: 5 + Math.floor(Math.random() * 3),
      rotation: Math.random() * TWO_PI,
      spin: (Math.random() - 0.5) * 0.0009,
      pulseOffset: Math.random() * TWO_PI,
      pulseSpeed: 0.45 + Math.random() * 0.9,
      alpha: 0.22 + nearness * 0.55 + Math.random() * 0.12,
      driftX: (Math.random() - 0.5) * STARFIELD_CONFIG.baseDrift * (0.4 + nearness),
      driftY: -(0.004 + Math.random() * 0.014) * (0.35 + nearness * 0.9),
    };
  });
}

function drawBloom(
  ctx: CanvasRenderingContext2D,
  bloom: Bloom,
  cx: number,
  cy: number,
  scale: number,
  alpha: number,
) {
  const color = BLOOM_COLORS[bloom.hueIndex];
  const size = bloom.size * scale;
  const petalLength = size * 0.72;
  const petalWidth = size * 0.42;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bloom.rotation);

  // Soft outer bokeh halo
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.55);
  halo.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.35})`);
  halo.addColorStop(0.45, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.12})`);
  halo.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.55, 0, TWO_PI);
  ctx.fill();

  // Petals — soft elliptical glow lobes
  for (let i = 0; i < bloom.petals; i += 1) {
    const angle = (i / bloom.petals) * TWO_PI;
    ctx.save();
    ctx.rotate(angle);
    const petal = ctx.createRadialGradient(0, -petalLength * 0.35, 0, 0, -petalLength * 0.2, petalLength);
    petal.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.95})`);
    petal.addColorStop(0.4, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.45})`);
    petal.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(0, -petalLength * 0.35, petalWidth * 0.55, petalLength * 0.7, 0, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  // Bright core
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.38);
  core.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.85})`);
  core.addColorStop(0.35, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.7})`);
  core.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.38, 0, TWO_PI);
  ctx.fill();

  ctx.restore();
}

export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext('2d', {alpha: false});
    if (!context) {
      return;
    }

    let width = 0;
    let height = 0;
    let blooms: Bloom[] = [];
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
      blooms = createBlooms(width, height, pickBloomCount(width, height));
      // Draw far blooms first so near blooms sit on top
      blooms.sort((a, b) => b.depth - a.depth);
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

      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.045;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.045;

      // Deep black canvas — not navy/purple
      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#000000';
      context.fillRect(0, 0, width, height);

      // Subtle vertical falloff so the upper void stays empty-black
      const sky = context.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, 'rgba(0, 0, 0, 1)');
      sky.addColorStop(0.35, 'rgba(0, 0, 0, 1)');
      sky.addColorStop(1, 'rgba(8, 10, 14, 1)');
      context.fillStyle = sky;
      context.fillRect(0, 0, width, height);

      context.globalCompositeOperation = 'lighter';

      for (let index = 0; index < blooms.length; index += 1) {
        const bloom = blooms[index];
        const nearness = 1 - bloom.depth;

        bloom.x += bloom.driftX * delta;
        bloom.y += bloom.driftY * delta;
        bloom.rotation += bloom.spin * delta;

        if (bloom.y < -bloom.size * 2) {
          bloom.y = height + bloom.size;
          bloom.x = Math.random() * width;
        }
        if (bloom.x < -bloom.size * 2) {
          bloom.x = width + bloom.size;
        } else if (bloom.x > width + bloom.size * 2) {
          bloom.x = -bloom.size;
        }

        const pulse =
          1 -
          STARFIELD_CONFIG.pulseAmount +
          Math.sin(time * 0.018 * bloom.pulseSpeed + bloom.pulseOffset) * STARFIELD_CONFIG.pulseAmount;
        const parallax = STARFIELD_CONFIG.parallaxStrength * nearness;
        const px = bloom.x + pointerCurrent.x * parallax;
        const py = bloom.y + pointerCurrent.y * parallax * 0.7;
        const scale = (0.35 + nearness * 0.9) * pulse;
        const alpha = clamp(bloom.alpha * (0.55 + nearness * 0.55) * pulse, 0.06, 0.95);

        drawBloom(context, bloom, px, py, scale, alpha);
      }

      context.globalCompositeOperation = 'source-over';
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
      <canvas ref={canvasRef} className={styles.starfieldCanvas} />
    </div>
  );
}
