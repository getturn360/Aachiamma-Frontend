import { useEffect, useRef, useState } from "react";

/**
 * ChristmasSnow — Site-wide interactive Christmas snowfall.
 *
 * Mounted in `ShoppingLayout` so it runs gently across every storefront page:
 *   1. Continuous depth-layered snowfall across the entire viewport.
 *   2. Soft pillowy snow accumulates along the bottom edge of the screen.
 *   3. Sweeping the mouse (or finger) across the snowbank parts/carves paths
 *      through it and launches sparkling snow-puff particles.
 *   4. Scrolling downward triggers a gentle extra cascade of tumbling flakes
 *      down into the bottom snowbank.
 *
 * Strictly `pointer-events: none` and `aria-hidden="true"` at `z-30` (below
 * navbar/modals/drawers at `z-50`). Respects `prefers-reduced-motion: reduce`.
 *
 * Easy to remove after Christmas:
 *   1. Delete this file.
 *   2. Remove the import and <ChristmasSnow /> line from
 *      `client/src/components/shopping-view/layout.jsx`.
 */

const BIN_WIDTH = 5; // Horizontal resolution (px) of bottom snowbank heightfield
const MAX_PUFFS = 160;
const MAX_CASCADE = 140;

function makeFlake(width, height, randomY = true) {
  const depth = Math.random(); // 0 = far/small, 1 = close/larger
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10 - Math.random() * 50,
    r: 1.2 + depth * 2.8,
    vy: 28 + depth * 46 + Math.random() * 14,
    vxBase: -6 + Math.random() * 12,
    swayAmp: 10 + Math.random() * 20,
    swayFreq: 0.65 + Math.random() * 1.05,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.45 + depth * 0.48,
    tint: depth > 0.5 ? "rgba(255, 255, 255," : "rgba(215, 234, 248,",
  };
}

function initBank(width, baseHeight, variation = 3.5) {
  const count = Math.max(12, Math.ceil(width / BIN_WIDTH) + 1);
  const arr = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    arr[i] =
      baseHeight +
      Math.sin(t * Math.PI * 3.1) * variation * 0.65 +
      Math.sin(t * Math.PI * 7.7 + 1.2) * variation * 0.35;
  }
  return arr;
}

function smoothBank(bank, maxHeight) {
  const n = bank.length;
  for (let i = 1; i < n - 1; i++) {
    const avg = (bank[i - 1] + bank[i] * 2 + bank[i + 1]) * 0.25;
    bank[i] += (avg - bank[i]) * 0.14;
    if (bank[i] > maxHeight) bank[i] = maxHeight;
    if (bank[i] < 0) bank[i] = 0;
  }
  bank[0] = Math.min(maxHeight, Math.max(0, bank[0] * 0.92 + bank[1] * 0.08));
  bank[n - 1] = Math.min(maxHeight, Math.max(0, bank[n - 1] * 0.92 + bank[n - 2] * 0.08));
}

function drawSnowbank(ctx, bank, width, height) {
  const n = bank.length;
  if (n < 2) return;

  let maxH = 0;
  for (let i = 0; i < n; i++) {
    if (bank[i] > maxH) maxH = bank[i];
  }
  if (maxH < 0.8) return;

  ctx.save();
  ctx.shadowColor = "rgba(116, 160, 194, 0.34)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = -2;

  ctx.beginPath();
  ctx.moveTo(0, height + 2);
  ctx.lineTo(0, height - bank[0]);

  for (let i = 1; i < n - 1; i++) {
    const x0 = i * BIN_WIDTH;
    const y0 = height - bank[i];
    const x1 = (i + 1) * BIN_WIDTH;
    const y1 = height - bank[i + 1];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  ctx.lineTo(width, height - bank[n - 1]);
  ctx.lineTo(width, height + 2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, height - maxH - 4, 0, height);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.97)");
  grad.addColorStop(0.55, "rgba(232, 243, 252, 0.96)");
  grad.addColorStop(1, "rgba(202, 224, 242, 0.97)");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.beginPath();
  ctx.moveTo(0, height - bank[0]);
  for (let i = 1; i < n - 1; i++) {
    const x0 = i * BIN_WIDTH;
    const y0 = height - bank[i];
    const x1 = (i + 1) * BIN_WIDTH;
    const y1 = height - bank[i + 1];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  ctx.lineTo(width, height - bank[n - 1]);
  ctx.strokeStyle = "rgba(162, 198, 224, 0.62)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function plowSnowbank(bank, puffs, localX, localY, vx, vy, canvasW, canvasH, maxBankH) {
  if (localX < -20 || localX > canvasW + 20) return;
  const distFromBottom = canvasH - localY;
  if (distFromBottom > maxBankH + 46 || distFromBottom < -18) return;

  const radiusPx = 42;
  const centerIdx = Math.round(localX / BIN_WIDTH);
  const idxRange = Math.ceil(radiusPx / BIN_WIDTH);
  const speed = Math.min(28, Math.hypot(vx, vy));
  const power = Math.max(0.35, speed / 10);
  let carved = 0;

  for (let i = Math.max(0, centerIdx - idxRange); i <= Math.min(bank.length - 1, centerIdx + idxRange); i++) {
    const binX = i * BIN_WIDTH;
    const d = Math.abs(binX - localX);
    if (d > radiusPx) continue;
    if (localY < canvasH - bank[i] - 28) continue;

    const falloff = 1 - d / radiusPx;
    const removeAmt = Math.min(bank[i], falloff * falloff * 5.4 * power);
    if (removeAmt > 0.15) {
      bank[i] -= removeAmt;
      carved += removeAmt;

      const pushSide = vx >= 0 ? 1 : -1;
      const sideIdx = i + pushSide * Math.min(6, Math.max(2, Math.round(idxRange * 0.7)));
      if (sideIdx >= 0 && sideIdx < bank.length) {
        bank[sideIdx] = Math.min(maxBankH + 6, bank[sideIdx] + removeAmt * 0.28);
      }
    }
  }

  const spawnCount = Math.min(10, Math.floor(carved * 0.65));
  for (let s = 0; s < spawnCount; s++) {
    if (puffs.length >= MAX_PUFFS) break;
    const spreadX = (Math.random() - 0.5) * 30;
    const idx = Math.max(0, Math.min(bank.length - 1, Math.round((localX + spreadX) / BIN_WIDTH)));
    puffs.push({
      x: localX + spreadX,
      y: canvasH - Math.max(2, bank[idx]) - Math.random() * 5,
      vx: vx * (0.28 + Math.random() * 0.36) + (Math.random() - 0.5) * 90,
      vy: -48 - Math.random() * 115 - Math.min(60, speed * 2.5),
      r: 1.6 + Math.random() * 2.8,
      alpha: 0.92,
      life: 0.75 + Math.random() * 0.55,
      age: 0,
    });
  }
}

export default function ChristmasSnow() {
  const canvasRef = useRef(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setEnabled(!mq.matches);
    sync();
    if (mq.addEventListener) mq.addEventListener("change", sync);
    else mq.addListener(sync);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", sync);
      else mq.removeListener(sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let maxBank = 28;
    let bank = new Float32Array(20);
    let flakes = [];
    const puffs = [];
    const cascade = [];

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 640;
      maxBank = isMobile ? 16 : 30;

      const prevBank = bank;
      bank = initBank(width, isMobile ? 6 : 9, isMobile ? 2.5 : 4.2);
      for (let i = 0; i < Math.min(prevBank.length, bank.length); i++) {
        bank[i] = Math.max(bank[i], Math.min(maxBank, prevBank[i]));
      }

      const desiredFlakes = isMobile ? 48 : Math.min(110, Math.max(72, Math.round(width / 14)));
      flakes = Array.from({ length: desiredFlakes }, () => makeFlake(width, height, true));
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    // Passive pointer tracking keeps canvas pointer-events: none
    let lastPx = null;
    let lastPy = null;
    let lastPt = 0;

    const handlePointer = (clientX, clientY) => {
      const now = performance.now();
      const dt = Math.max(0.008, Math.min(0.08, (now - lastPt) / 1000 || 0.016));
      const vx = lastPx == null ? 0 : ((clientX - lastPx) / dt) * 0.08;
      const vy = lastPy == null ? 0 : ((clientY - lastPy) / dt) * 0.08;
      lastPx = clientX;
      lastPy = clientY;
      lastPt = now;

      plowSnowbank(bank, puffs, clientX, clientY, vx, vy, width, height, maxBank);
    };

    const onPointerMove = (e) => handlePointer(e.clientX, e.clientY);
    const onTouchMove = (e) => {
      const t = e.touches && e.touches[0];
      if (t) handlePointer(t.clientX, t.clientY);
    };
    const resetPointer = () => {
      lastPx = null;
      lastPy = null;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("pointerleave", resetPointer, { passive: true });
    window.addEventListener("touchend", resetPointer, { passive: true });

    let lastScrollY = window.scrollY;
    const onScroll = () => {
      const currY = window.scrollY;
      const dy = currY - lastScrollY;
      lastScrollY = currY;

      if (dy > 3) {
        const spawnCount = Math.min(
          MAX_CASCADE - cascade.length,
          Math.max(2, Math.min(18, Math.round(dy * 0.08)))
        );
        for (let s = 0; s < spawnCount; s++) {
          if (cascade.length >= MAX_CASCADE) break;
          cascade.push({
            x: Math.random() * width,
            y: Math.random() * height * 0.35,
            vx: (Math.random() - 0.5) * 40,
            vy: 130 + Math.random() * 190 + Math.min(160, dy * 1.2),
            r: 1.8 + Math.random() * 3.0,
            alpha: 0.72 + Math.random() * 0.25,
          });
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      // 1) Continuous full-viewport snowfall
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x += (f.vxBase + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * dt;

        if (f.x < -12) f.x = width + 10;
        if (f.x > width + 12) f.x = -10;

        const idx = Math.max(0, Math.min(bank.length - 1, Math.round(f.x / BIN_WIDTH)));
        if (f.y >= height - bank[idx]) {
          const deposit = 0.08 + f.r * 0.032;
          bank[idx] = Math.min(maxBank, bank[idx] + deposit);
          if (idx > 0) bank[idx - 1] = Math.min(maxBank, bank[idx - 1] + deposit * 0.45);
          if (idx < bank.length - 1) {
            bank[idx + 1] = Math.min(maxBank, bank[idx + 1] + deposit * 0.45);
          }
          flakes[i] = makeFlake(width, height, false);
          continue;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `${f.tint} ${f.alpha.toFixed(2)})`;
        ctx.fill();
      }

      // 2) Scroll-triggered cascading snowflakes
      for (let i = cascade.length - 1; i >= 0; i--) {
        const c = cascade[i];
        c.vy = Math.min(540, c.vy + 300 * dt);
        c.x += (c.vx + Math.sin(elapsed * 2.4 + i) * 18) * dt;
        c.y += c.vy * dt;

        const idx = Math.max(0, Math.min(bank.length - 1, Math.round(c.x / BIN_WIDTH)));
        if (c.y >= height - bank[idx]) {
          const add = 0.25 + c.r * 0.14;
          bank[idx] = Math.min(maxBank, bank[idx] + add);
          if (idx > 0) bank[idx - 1] = Math.min(maxBank, bank[idx - 1] + add * 0.5);
          if (idx < bank.length - 1) {
            bank[idx + 1] = Math.min(maxBank, bank[idx + 1] + add * 0.5);
          }
          cascade.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${c.alpha.toFixed(2)})`;
        ctx.fill();
      }

      // 3) Smooth pillowy ground snowbank along bottom of screen
      smoothBank(bank, maxBank);
      drawSnowbank(ctx, bank, width, height);

      // 4) Interactive flying snow-puff particles launched by mouse/touch sweep
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          puffs.splice(i, 1);
          continue;
        }
        p.vy += 260 * dt;
        p.vx *= 0.97;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const idx = Math.max(0, Math.min(bank.length - 1, Math.round(p.x / BIN_WIDTH)));
        if (p.y >= height - bank[idx] && p.vy > 0) {
          bank[idx] = Math.min(maxBank + 5, bank[idx] + p.r * 0.3);
          puffs.splice(i, 1);
          continue;
        }

        const fade = 1 - p.age / p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.65 + fade * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(236, 246, 255, ${(p.alpha * fade).toFixed(3)})`;
        ctx.fill();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("pointerleave", resetPointer);
      window.removeEventListener("touchend", resetPointer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 30 }}
    />
  );
}
