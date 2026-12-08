'use client';

import {useEffect, useRef} from 'react';
import styles from './starfield.module.css';

type Bloom = {
  /** Normalized lateral anchor 0–1 */
  nx: number;
  /** Normalized vertical anchor 0–1 (biased lower) */
  ny: number;
  /** Depth: far = maxZ → approaches → recycle at nearClip */
  z: number;
  baseSize: number;
  hueIndex: number;
  petals: number;
  rotation: number;
  spin: number;
  pulseOffset: number;
  pulseSpeed: number;
  alpha: number;
  approachSpeed: number;
  /** Horizontal travel: -1 = right→left, +1 = left→right */
  laneSign: number;
  driftNx: number;
  driftNy: number;
};

type Pointer = {x: number; y: number};

const BLOOM_COLORS: ReadonlyArray<Readonly<{r: number; g: number; b: number}>> = [
  {r: 72, g: 220, b: 255},
  {r: 255, g: 72, b: 196},
  {r: 255, g: 148, b: 64},
  {r: 164, g: 236, b: 148},
  {r: 120, g: 190, b: 255},
  {r: 255, g: 110, b: 160},
];

export const STARFIELD_CONFIG = {
  density: 0.00028,
  minBlooms: 140,
  maxBlooms: 280,
  maxZ: 1,
  nearClip: 0.28,
  /** How strongly positions radiate outward as blooms approach */
  expandPower: 1,
  sizeAtFar: 7,
  sizeAtNear: 78,
  maxSizeFraction: 0.22,
  lowerFieldBias: 2.5,
  approachSpeed: 0.0017,
  approachVariance: 0.0012,
  parallaxStrength: 16,
  pulseAmount: 0.11,
  /** Strong cross-screen drift so L→R / R→L reads clearly while approaching */
  lateralDriftMin: 0.00055,
  lateralDriftMax: 0.00135,
  /** Mild arc so some blooms sweep “around” toward the other side */
  arcDrift: 0.00028,
};

const TWO_PI = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function pickBloomCount(width: number, height: number): number {
  const count = Math.round(width * height * STARFIELD_CONFIG.density);
  return clamp(count, STARFIELD_CONFIG.minBlooms, STARFIELD_CONFIG.maxBlooms);
}

function biasedNy(): number {
  const t = Math.pow(Math.random(), 1 / STARFIELD_CONFIG.lowerFieldBias);
  return 0.34 + t * 0.62;
}

function randomizeBloom(bloom: Bloom, z: number) {
  // Half the field goes left→right, half right→left; spawn from the far side of travel.
  const laneSign = Math.random() < 0.5 ? 1 : -1;
  bloom.laneSign = laneSign;
  bloom.nx =
    laneSign > 0
      ? -0.02 + Math.random() * 0.38 // enter from left, travel right
      : 0.62 + Math.random() * 0.4; // enter from right, travel left
  bloom.ny = biasedNy();
  bloom.z = z;
  bloom.baseSize = 0.75 + Math.random() * 0.55;
  bloom.hueIndex = Math.floor(Math.random() * BLOOM_COLORS.length);
  bloom.petals = 5 + Math.floor(Math.random() * 3);
  bloom.rotation = Math.random() * TWO_PI;
  bloom.spin = (Math.random() - 0.5) * 0.0015;
  bloom.pulseOffset = Math.random() * TWO_PI;
  bloom.pulseSpeed = 0.45 + Math.random() * 0.9;
  bloom.alpha = 0.35 + Math.random() * 0.35;
  bloom.approachSpeed =
    STARFIELD_CONFIG.approachSpeed + Math.random() * STARFIELD_CONFIG.approachVariance;
  const speed =
    STARFIELD_CONFIG.lateralDriftMin +
    Math.random() * (STARFIELD_CONFIG.lateralDriftMax - STARFIELD_CONFIG.lateralDriftMin);
  bloom.driftNx = laneSign * speed;
  // Slight vertical arc toward center then past — “around to the other side”
  const towardMid = bloom.ny < 0.62 ? 1 : -1;
  bloom.driftNy = towardMid * STARFIELD_CONFIG.arcDrift * (0.35 + Math.random());
}

function createBlooms(count: number): Bloom[] {
  return Array.from({length: count}, () => {
    const bloom = {} as Bloom;
    randomizeBloom(
      bloom,
      STARFIELD_CONFIG.nearClip + Math.random() * (STARFIELD_CONFIG.maxZ - STARFIELD_CONFIG.nearClip),
    );
    return bloom;
  });
}

function drawBloom(
  ctx: CanvasRenderingContext2D,
  bloom: Bloom,
  cx: number,
  cy: number,
  size: number,
  alpha: number,
) {
  const color = BLOOM_COLORS[bloom.hueIndex];
  const petalLength = size * 0.72;
  const petalWidth = size * 0.42;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bloom.rotation);

  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.4);
  halo.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.28})`);
  halo.addColorStop(0.5, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.08})`);
  halo.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.4, 0, TWO_PI);
  ctx.fill();

  for (let i = 0; i < bloom.petals; i += 1) {
    const angle = (i / bloom.petals) * TWO_PI;
    ctx.save();
    ctx.rotate(angle);
    const petal = ctx.createRadialGradient(0, -petalLength * 0.35, 0, 0, -petalLength * 0.2, petalLength);
    petal.addColorStop(0, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.88})`);
    petal.addColorStop(0.45, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.38})`);
    petal.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(0, -petalLength * 0.35, petalWidth * 0.55, petalLength * 0.7, 0, 0, TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.34);
  core.addColorStop(0, `rgba(255, 255, 255, ${alpha * 0.72})`);
  core.addColorStop(0.4, `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha * 0.55})`);
  core.addColorStop(1, `rgba(${color.r}, ${color.g}, ${color.b}, 0)`);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.34, 0, TWO_PI);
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
      blooms = createBlooms(pickBloomCount(width, height));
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

      context.globalCompositeOperation = 'source-over';
      context.fillStyle = '#000000';
      context.fillRect(0, 0, width, height);

      const maxSize = Math.min(width, height) * STARFIELD_CONFIG.maxSizeFraction;
      const vanishX = 0.5;
      const vanishY = 0.48;
      const zRange = STARFIELD_CONFIG.maxZ - STARFIELD_CONFIG.nearClip;

      for (let index = 0; index < blooms.length; index += 1) {
        const bloom = blooms[index];
        bloom.z -= bloom.approachSpeed * delta;
        // Lateral sweep speeds up a bit as blooms near the viewer
        const nearBoost =
          1 +
          0.85 *
            clamp(
              1 - (bloom.z - STARFIELD_CONFIG.nearClip) / zRange,
              0,
              1,
            );
        bloom.nx += bloom.driftNx * nearBoost * delta;
        bloom.ny += bloom.driftNy * delta;
        bloom.rotation += bloom.spin * delta;

        // Finished crossing to the opposite side — recycle
        if (
          (bloom.laneSign > 0 && bloom.nx > 1.08) ||
          (bloom.laneSign < 0 && bloom.nx < -0.08) ||
          bloom.ny < 0.15 ||
          bloom.ny > 1.08
        ) {
          randomizeBloom(bloom, STARFIELD_CONFIG.maxZ);
          continue;
        }

        if (bloom.z <= STARFIELD_CONFIG.nearClip) {
          randomizeBloom(bloom, STARFIELD_CONFIG.maxZ);
        }
      }

      blooms.sort((a, b) => b.z - a.z);

      for (let index = 0; index < blooms.length; index += 1) {
        const bloom = blooms[index];
        const nearness = clamp(1 - (bloom.z - STARFIELD_CONFIG.nearClip) / zRange, 0, 1);
        // expand: 1 at far → grows as z shrinks so blooms rush toward / past the viewer
        const expand = Math.pow(STARFIELD_CONFIG.maxZ / bloom.z, STARFIELD_CONFIG.expandPower);

        const pxNorm = vanishX + (bloom.nx - vanishX) * expand;
        const pyNorm = vanishY + (bloom.ny - vanishY) * expand;
        const parallax = STARFIELD_CONFIG.parallaxStrength * nearness;
        const px = pxNorm * width + pointerCurrent.x * parallax;
        const py = pyNorm * height + pointerCurrent.y * parallax * 0.65;

        const pulse =
          1 -
          STARFIELD_CONFIG.pulseAmount +
          Math.sin(time * 0.018 * bloom.pulseSpeed + bloom.pulseOffset) * STARFIELD_CONFIG.pulseAmount;

        const sizeTarget =
          (STARFIELD_CONFIG.sizeAtFar +
            (STARFIELD_CONFIG.sizeAtNear - STARFIELD_CONFIG.sizeAtFar) * nearness) *
          bloom.baseSize *
          pulse;
        const size = Math.min(sizeTarget, maxSize);

        if (sizeTarget > maxSize * 1.05) {
          randomizeBloom(bloom, STARFIELD_CONFIG.maxZ);
          continue;
        }

        const farFade = nearness < 0.06 ? nearness / 0.06 : 1;
        const nearFade = nearness > 0.82 ? (1 - nearness) / 0.18 : 1;
        const alpha = clamp(
          bloom.alpha * farFade * nearFade * (0.4 + nearness * 0.5) * pulse,
          0.04,
          0.78,
        );

        if (size < 1.5 || alpha < 0.04) {
          continue;
        }

        if (px < -size * 2 || px > width + size * 2 || py < -size * 2 || py > height + size * 2) {
          if (nearness > 0.65) {
            randomizeBloom(bloom, STARFIELD_CONFIG.maxZ);
          }
          continue;
        }

        // Soft glow bloom without additive white-out; lighten only the tiny halo
        context.globalCompositeOperation = 'source-over';
        drawBloom(context, bloom, px, py, size, alpha);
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
