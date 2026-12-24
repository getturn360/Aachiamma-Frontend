/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import reindeerSleighImg from "@/assets/santa-jar/reindeer-sleigh.png";

/**
 * SantaNavbarRunner — Seasonal "Reindeer Navbar Adventure" overlay.
 * (Kept under the same filename/export so header.jsx stays untouched.)
 *
 * Easy to remove after Christmas:
 *   1. Delete this file and `client/src/assets/santa-jar/`.
 *   2. Remove the import, headerInnerRef, z-10/z-20 wrappers, and
 *      <SantaNavbarRunner /> line from `client/src/components/shopping-view/header.jsx`.
 *
 * Measures actual visible navigation link positions inside the header inner
 * container and runs the adorable reindeer + gift sleigh cutout along the
 * navbar floor, gracefully leaping in a natural upward arc over every nav link.
 */

const REINDEER_W = 50; // matches 201x260 aspect ratio (~0.773)
const REINDEER_H = 64;
const FLOOR_Y = 78; // Hooves track right along the navbar bottom edge (80px bar)
const MIN_GAP_FOR_FULL_LAND = 28; // px gap between visual words to land all the way down
const RUN_SPEED = 108; // px/sec lively trotting pace on ground
const JUMP_SPEED = 100; // px/sec graceful horizontal pace while leaping over a link
const LOGO_HIDE_DURATION = 0.6; // sec spent quietly passing behind the logo
const END_PAUSE_DURATION = 0.65; // sec brief pause before seamlessly restarting
const MAX_SNOWFLAKES = 7;
const DESKTOP_BREAKPOINT = 1024; // Matches Tailwind `lg:` where desktop MenuItems appear

/**
 * Returns the visual bounding box of an element relative to `containerRect`.
 * Uses text-node Range rects for plain text links so invisible horizontal/vertical
 * padding doesn't skew where the reindeer takes off, peaks, or lands.
 */
function getVisualRect(el, containerRect) {
  const boxRect = el.getBoundingClientRect();
  if (boxRect.width <= 0 || boxRect.height <= 0) return null;

  const cs = window.getComputedStyle(el);
  const hasVisibleBox =
    (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor !== "rgba(0, 0, 0, 0)") ||
    (cs.backgroundColor &&
      cs.backgroundColor !== "rgba(0, 0, 0, 0)" &&
      cs.backgroundColor !== "transparent");

  if (hasVisibleBox) {
    return {
      left: boxRect.left - containerRect.left,
      right: boxRect.right - containerRect.left,
      top: boxRect.top - containerRect.top,
      bottom: boxRect.bottom - containerRect.top,
    };
  }

  try {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let minLeft = Infinity;
    let maxRight = -Infinity;
    let minTop = Infinity;
    let maxBottom = -Infinity;
    let node;

    while ((node = walker.nextNode())) {
      if (!node.textContent || !node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        if (r.width <= 0 || r.height <= 0) continue;
        minLeft = Math.min(minLeft, r.left);
        maxRight = Math.max(maxRight, r.right);
        minTop = Math.min(minTop, r.top);
        maxBottom = Math.max(maxBottom, r.bottom);
      }
    }

    if (minLeft < maxRight) {
      return {
        left: minLeft - containerRect.left,
        right: maxRight - containerRect.left,
        top: minTop - containerRect.top,
        bottom: maxBottom - containerRect.top,
      };
    }
  } catch {
    // Fall back to element bounding box below
  }

  return {
    left: boxRect.left - containerRect.left,
    right: boxRect.right - containerRect.left,
    top: boxRect.top - containerRect.top,
    bottom: boxRect.bottom - containerRect.top,
  };
}

function isElementVisible(el, clipRect) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 1 || r.height <= 1) return false;
  const cs = window.getComputedStyle(el);
  if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) {
    return false;
  }
  if (clipRect) {
    if (r.right <= clipRect.left + 4 || r.left >= clipRect.right - 4) return false;
  }
  return true;
}

function buildTimeline(container) {
  if (!container) return null;
  const cRect = container.getBoundingClientRect();
  if (cRect.width < DESKTOP_BREAKPOINT - 40) return null;

  // Locate logo bounds (center obstacle — reindeer fades smoothly behind it).
  // Use the non-rotating wrapper link center + offsetWidth so the 3D flip
  // animation doesn't shift the tunnel bounds mid-run.
  const logoLink = container.querySelector('a[aria-label="home"]');
  let logoZone = null;
  if (logoLink) {
    const lr = logoLink.getBoundingClientRect();
    if (lr.width > 0) {
      const logoCenterX = lr.left + lr.width / 2 - cRect.left;
      const logoImg = logoLink.querySelector("img");
      const imgWidth = logoImg ? logoImg.offsetWidth || 96 : 96;
      const halfW = imgWidth / 2 + 12;
      logoZone = {
        left: logoCenterX - halfW,
        right: logoCenterX + halfW,
      };
    }
  }

  // Gather LEFT desktop navigation links (inside the <nav> container)
  const leftLinks = [];
  const navEl = container.querySelector("nav");
  if (navEl) {
    const navRect = navEl.getBoundingClientRect();
    const candidates = navEl.querySelectorAll("label, button, a");
    candidates.forEach((el) => {
      if (!isElementVisible(el, navRect)) return;
      const vr = getVisualRect(el, cRect);
      if (!vr) return;
      if (logoZone && vr.right > logoZone.left + 4) return;
      leftLinks.push(vr);
    });
  }

  // Gather RIGHT desktop navigation links (About, Blog, FAQ, Contact)
  const rightLinks = [];
  const searchBtn = container.querySelector('button[aria-label="go to search"]');
  const rightTextContainer = searchBtn?.parentElement;
  if (rightTextContainer) {
    const candidates = rightTextContainer.querySelectorAll("button, a");
    candidates.forEach((el) => {
      if (el === searchBtn) return;
      if (el.getAttribute("aria-label") === "go to search") return;
      if (!isElementVisible(el, cRect)) return;
      const vr = getVisualRect(el, cRect);
      if (!vr) return;
      if (logoZone && vr.left < logoZone.right - 4) return;
      rightLinks.push(vr);
    });
  }

  leftLinks.sort((a, b) => a.left - b.left);
  rightLinks.sort((a, b) => a.left - b.left);

  const dedupe = (list) => {
    const out = [];
    for (const item of list) {
      const prev = out[out.length - 1];
      if (prev && Math.abs(prev.left - item.left) < 4 && Math.abs(prev.right - item.right) < 4) {
        continue;
      }
      out.push(item);
    }
    return out;
  };

  const left = dedupe(leftLinks);
  const right = dedupe(rightLinks);

  if (left.length === 0 && right.length === 0) return null;

  const segments = [];
  let totalTime = 0;

  const pushSeg = (seg) => {
    if (seg.duration <= 0.01) return;
    segments.push({ ...seg, startTime: totalTime, endTime: totalTime + seg.duration });
    totalTime += seg.duration;
  };

  const buildGroup = (links, groupStartX, groupEndX, fadeInStart, fadeOutEnd) => {
    let cursorX = groupStartX;

    for (let i = 0; i < links.length; i++) {
      const link = links[i];
      const prevLink = i > 0 ? links[i - 1] : null;
      const nextLink = i < links.length - 1 ? links[i + 1] : null;

      const prevGap = prevLink ? link.left - prevLink.right : 48;
      const nextGap = nextLink ? nextLink.left - link.right : 48;

      const takeoffPad = Math.min(14, Math.max(4, prevGap / 2));
      const landingPad = Math.min(14, Math.max(4, nextGap / 2));

      const jumpStartX = Math.max(cursorX, link.left - takeoffPad);
      const jumpEndX = Math.min(groupEndX, link.right + landingPad);

      if (jumpStartX - cursorX > 2) {
        pushSeg({
          type: "run",
          x0: cursorX,
          x1: jumpStartX,
          y0: FLOOR_Y,
          y1: FLOOR_Y,
          duration: (jumpStartX - cursorX) / RUN_SPEED,
          fadeInStart,
          fadeOutEnd,
        });
      }

      const startY =
        !prevLink || prevGap >= MIN_GAP_FOR_FULL_LAND
          ? FLOOR_Y
          : FLOOR_Y - Math.min(14, (MIN_GAP_FOR_FULL_LAND - prevGap) * 0.9);
      const endY =
        !nextLink || nextGap >= MIN_GAP_FOR_FULL_LAND
          ? FLOOR_Y
          : FLOOR_Y - Math.min(14, (MIN_GAP_FOR_FULL_LAND - nextGap) * 0.9);

      // Clear nicely above the link when TopBar headroom is present; clamped smoothly
      // inside tick() when scrolled to top: 0 so the antlers are never cut off.
      const targetPeakY = Math.min(38, Math.max(30, link.top + 4));
      const jumpDist = Math.max(46, jumpEndX - jumpStartX);
      const jumpDuration = Math.max(0.46, Math.min(0.86, jumpDist / JUMP_SPEED));

      pushSeg({
        type: "jump",
        x0: jumpStartX,
        x1: jumpEndX,
        y0: startY,
        y1: endY,
        peakY: targetPeakY,
        duration: jumpDuration,
        fadeInStart,
        fadeOutEnd,
      });

      cursorX = jumpEndX;
    }

    if (groupEndX - cursorX > 2) {
      pushSeg({
        type: "run",
        x0: cursorX,
        x1: groupEndX,
        y0: FLOOR_Y,
        y1: FLOOR_Y,
        duration: (groupEndX - cursorX) / RUN_SPEED,
        fadeInStart,
        fadeOutEnd,
      });
    }
  };

  const entryX = -18;
  const leftEndX = logoZone ? logoZone.left + 6 : cRect.width * 0.45;
  const rightStartX = logoZone ? logoZone.right - 6 : cRect.width * 0.55;
  const lastRight = right.length > 0 ? right[right.length - 1] : null;
  const rightEndX = lastRight ? Math.min(cRect.width - 14, lastRight.right + 38) : cRect.width;

  if (left.length > 0) {
    buildGroup(
      left,
      entryX,
      leftEndX,
      { from: entryX, to: entryX + 36 },
      logoZone ? { from: leftEndX - 26, to: leftEndX } : null
    );
  }

  if (logoZone && left.length > 0 && right.length > 0) {
    pushSeg({
      type: "hide",
      x0: leftEndX,
      x1: rightStartX,
      y0: FLOOR_Y,
      y1: FLOOR_Y,
      duration: LOGO_HIDE_DURATION,
    });
  }

  if (right.length > 0) {
    buildGroup(
      right,
      rightStartX,
      rightEndX,
      logoZone ? { from: rightStartX, to: rightStartX + 26 } : { from: rightStartX, to: rightStartX + 36 },
      { from: rightEndX - 32, to: rightEndX }
    );
  }

  pushSeg({
    type: "pause",
    x0: rightEndX,
    x1: rightEndX,
    y0: FLOOR_Y,
    y1: FLOOR_Y,
    duration: END_PAUSE_DURATION,
  });

  return { segments, totalTime };
}

function computeOpacity(x, seg) {
  let alpha = 1;
  if (seg.fadeInStart) {
    const t = (x - seg.fadeInStart.from) / (seg.fadeInStart.to - seg.fadeInStart.from);
    alpha = Math.min(alpha, Math.max(0, Math.min(1, t)));
  }
  if (seg.fadeOutEnd) {
    const t = (seg.fadeOutEnd.to - x) / (seg.fadeOutEnd.to - seg.fadeOutEnd.from);
    alpha = Math.min(alpha, Math.max(0, Math.min(1, t)));
  }
  return alpha;
}

export default function SantaNavbarRunner({ containerRef }) {
  const runnerRef = useRef(null);
  const shadowRef = useRef(null);
  const flakeRefs = useRef([]);
  const timelineRef = useRef(null);
  const stateRef = useRef({
    elapsed: 0,
    lastFrame: 0,
    headroom: 28,
    flakeSpawnAccum: 0,
    flakeCursor: 0,
    flakes: Array.from({ length: MAX_SNOWFLAKES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 1,
      rot: 0,
      vrot: 0,
    })),
  });

  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const widthMq = window.matchMedia(`(min-width: ${DESKTOP_BREAKPOINT}px)`);

    const sync = () => {
      setEnabled(!motionMq.matches && widthMq.matches);
    };

    sync();

    const addListener = (mq, fn) => {
      if (mq.addEventListener) mq.addEventListener("change", fn);
      else mq.addListener(fn);
    };
    const removeListener = (mq, fn) => {
      if (mq.removeEventListener) mq.removeEventListener("change", fn);
      else mq.removeListener(fn);
    };

    addListener(motionMq, sync);
    addListener(widthMq, sync);

    return () => {
      removeListener(motionMq, sync);
      removeListener(widthMq, sync);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const container = containerRef?.current;
    if (!container) return undefined;

    let rafMeasure = 0;
    const updateHeadroom = () => {
      const rect = container.getBoundingClientRect();
      stateRef.current.headroom = window.scrollY > 0 ? 0 : Math.max(0, rect.top);
    };

    const scheduleMeasure = () => {
      if (rafMeasure) cancelAnimationFrame(rafMeasure);
      rafMeasure = requestAnimationFrame(() => {
        rafMeasure = 0;
        updateHeadroom();
        const next = buildTimeline(container);
        timelineRef.current = next;
        if (next && stateRef.current.elapsed >= next.totalTime) {
          stateRef.current.elapsed = 0;
        }
      });
    };

    scheduleMeasure();

    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleMeasure).catch(() => {});
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleMeasure) : null;
    resizeObserver?.observe(container);

    const mutationObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver((mutations) => {
            const hasRelevantChange = mutations.some((m) => {
              const target = m.target instanceof Element ? m.target : m.target?.parentElement;
              return !target || !target.closest(".reindeer-navbar-layer");
            });
            if (hasRelevantChange) scheduleMeasure();
          })
        : null;
    mutationObserver?.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("scroll", updateHeadroom, { passive: true });
    const settleTimer = window.setTimeout(scheduleMeasure, 600);

    return () => {
      if (rafMeasure) cancelAnimationFrame(rafMeasure);
      window.clearTimeout(settleTimer);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("scroll", updateHeadroom);
    };
  }, [enabled, containerRef]);

  useEffect(() => {
    if (!enabled) return undefined;

    let rafId = 0;
    stateRef.current.lastFrame = performance.now();

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);

      const st = stateRef.current;
      const dt = Math.min(0.05, Math.max(0, (now - st.lastFrame) / 1000));
      st.lastFrame = now;

      const el = runnerRef.current;
      const shadowEl = shadowRef.current;
      const tl = timelineRef.current;

      if (!el || !tl || tl.totalTime <= 0) {
        if (el) el.style.opacity = "0";
        if (shadowEl) shadowEl.style.opacity = "0";
        return;
      }

      st.elapsed = (st.elapsed + dt) % tl.totalTime;

      let seg = tl.segments[tl.segments.length - 1];
      for (let i = 0; i < tl.segments.length; i++) {
        if (st.elapsed >= tl.segments[i].startTime && st.elapsed <= tl.segments[i].endTime) {
          seg = tl.segments[i];
          break;
        }
      }

      const localT =
        seg.duration > 0 ? Math.max(0, Math.min(1, (st.elapsed - seg.startTime) / seg.duration)) : 0;

      let x = seg.x0 + (seg.x1 - seg.x0) * localT;
      let y = FLOOR_Y;
      let opacity = 0;
      let tiltDeg = 0;
      let scaleX = 1;
      let scaleY = 1;
      let isJumping = false;
      let heightAboveFloor = 0;

      if (seg.type === "run") {
        // Cheerful trotting hop & gentle wiggle with the gift sleigh
        const bob = Math.abs(Math.sin(st.elapsed * 12.5)) * 4.5;
        y = FLOOR_Y - bob;
        opacity = computeOpacity(x, seg);
        tiltDeg = Math.sin(st.elapsed * 12.5) * 4.2 + 1;
        heightAboveFloor = bob;
      } else if (seg.type === "jump") {
        isJumping = true;
        // Clamp jump height cleanly if scrolled to top: 0 so antlers never clip
        const minAllowedY = REINDEER_H - Math.max(0, st.headroom - 2);
        const clampedPeakY = Math.max(seg.peakY, Math.min(minAllowedY, FLOOR_Y - 18));
        const baseY = seg.y0 + (seg.y1 - seg.y0) * localT;
        const arc = Math.pow(Math.sin(Math.PI * localT), 0.72);
        y = baseY - (baseY - clampedPeakY) * arc;
        opacity = computeOpacity(x, seg);
        heightAboveFloor = Math.max(0, FLOOR_Y - y);

        if (localT < 0.14) {
          const p = localT / 0.14;
          scaleX = 0.96 + 0.08 * p;
          scaleY = 1.04 - 0.04 * p;
          tiltDeg = -11 * p;
        } else if (localT > 0.88) {
          const p = (localT - 0.88) / 0.12;
          scaleX = 1 + 0.07 * Math.sin(p * Math.PI);
          scaleY = 1 - 0.06 * Math.sin(p * Math.PI);
          tiltDeg = 9 * (1 - p);
        } else {
          const airP = (localT - 0.14) / 0.74;
          tiltDeg = -11 + 21 * airP;
          scaleX = 1.03;
          scaleY = 0.97;
        }
      } else {
        opacity = 0;
      }

      const leftPx = x - REINDEER_W / 2;
      const topPx = y - REINDEER_H;
      el.style.transform = `translate3d(${leftPx.toFixed(1)}px, ${topPx.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);

      if (shadowEl) {
        const shadowScale = Math.max(0.32, 1 - heightAboveFloor / 68);
        const shadowAlpha = opacity * Math.max(0.2, 1 - heightAboveFloor / 60);
        shadowEl.style.transform = `translate3d(${(x - 20).toFixed(1)}px, ${(FLOOR_Y - 2.5).toFixed(1)}px, 0) scaleX(${shadowScale.toFixed(3)})`;
        shadowEl.style.opacity = shadowAlpha.toFixed(3);
      }

      // Emit delicate frosted snowflakes trailing behind the gift sleigh
      st.flakeSpawnAccum += dt;
      if (opacity > 0.45 && st.flakeSpawnAccum >= (isJumping ? 0.12 : 0.2)) {
        st.flakeSpawnAccum = 0;
        const flake = st.flakes[st.flakeCursor];
        st.flakeCursor = (st.flakeCursor + 1) % MAX_SNOWFLAKES;
        flake.active = true;
        flake.x = x - 24 - Math.random() * 6;
        flake.y = y - 16 - Math.random() * 22;
        flake.vx = -16 - Math.random() * 20;
        flake.vy = 6 + Math.random() * 12;
        flake.age = 0;
        flake.life = 0.8 + Math.random() * 0.45;
        flake.rot = Math.random() * 360;
        flake.vrot = (Math.random() - 0.5) * 120;
      }

      for (let i = 0; i < MAX_SNOWFLAKES; i++) {
        const f = st.flakes[i];
        const fEl = flakeRefs.current[i];
        if (!fEl) continue;

        if (!f.active) {
          fEl.style.opacity = "0";
          continue;
        }

        f.age += dt;
        if (f.age >= f.life) {
          f.active = false;
          fEl.style.opacity = "0";
          continue;
        }

        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;

        const p = f.age / f.life;
        const fAlpha = (1 - p) * Math.min(1, p * 4) * 0.85;
        const fScale = 0.65 + (1 - p) * 0.45;
        fEl.style.transform = `translate3d(${f.x.toFixed(1)}px, ${f.y.toFixed(1)}px, 0) rotate(${f.rot.toFixed(0)}deg) scale(${fScale.toFixed(2)})`;
        fEl.style.opacity = fAlpha.toFixed(3);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div className="reindeer-navbar-layer hidden lg:block" aria-hidden="true">
      {/* Trailing tiny frosted snowflakes */}
      {Array.from({ length: MAX_SNOWFLAKES }).map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            flakeRefs.current[i] = el;
          }}
          className="reindeer-snowflake"
        >
          <svg viewBox="0 0 12 12" width="12" height="12" fill="none">
            <path
              d="M6 1v10M1 6h10M2.5 2.5l7 7M9.5 2.5l-7 7"
              stroke={i % 2 === 0 ? "#4DA8C7" : "#7AC3DC"}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </span>
      ))}

      {/* Subtle floor contact shadow */}
      <div ref={shadowRef} className="reindeer-shadow" />

      {/* Cute reindeer pulling gift sleigh (transparent PNG, mirrored to face right) */}
      <div ref={runnerRef} className="reindeer-runner">
        <img
          src={reindeerSleighImg}
          alt=""
          className="reindeer-img"
          draggable={false}
        />
      </div>

      <style>{`
        .reindeer-navbar-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          user-select: none;
          z-index: 1; /* Behind nav links (z-10) & logo (z-20) so nothing is ever blocked */
          overflow-x: clip;
          overflow-y: visible;
        }

        .reindeer-runner {
          position: absolute;
          top: 0;
          left: 0;
          width: ${REINDEER_W}px;
          height: ${REINDEER_H}px;
          transform-origin: 50% 100%;
          will-change: transform, opacity;
          opacity: 0;
          filter: drop-shadow(0 2px 3px rgba(15, 23, 42, 0.2));
        }

        .reindeer-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
          pointer-events: none;
          user-select: none;
        }

        .reindeer-shadow {
          position: absolute;
          top: 0;
          left: 0;
          width: 40px;
          height: 4px;
          border-radius: 999px;
          background: radial-gradient(ellipse at center, rgba(8, 102, 95, 0.26) 0%, rgba(8, 102, 95, 0) 75%);
          transform-origin: 50% 50%;
          will-change: transform, opacity;
          opacity: 0;
        }

        .reindeer-snowflake {
          position: absolute;
          top: 0;
          left: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          will-change: transform, opacity;
          opacity: 0;
        }

        @media (prefers-reduced-motion: reduce) {
          .reindeer-navbar-layer {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
