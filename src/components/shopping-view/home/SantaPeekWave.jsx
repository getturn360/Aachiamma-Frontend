import santaPeekBodyImg from "@/assets/santa-peek/santa-peek-body.png";
import santaPeekHandImg from "@/assets/santa-peek/santa-peek-hand.png";

/**
 * SantaPeekWave — Seasonal homepage hero animation ("Santa Peeking and Waving").
 *
 * Uses the user-provided Santa Claus illustration cropped strictly to his
 * upper body (waist/belt up — NO lower body or legs) and split into two
 * seamless PNG layers so his waving hand animates INDEPENDENTLY inside his
 * white fur cuff while his head, face, chest, and body stay completely steady.
 *
 * Sequence (11s continuous loop):
 *   1. Peeks smoothly in from the right edge of the hero banner.
 *   2. Holds steady with a cheerful smile (subtle natural gaze/settle).
 *   3. Independently waves his raised red-mittened hand side-to-side (4 waves).
 *   4. Retreats smoothly back behind the right edge, pauses, and repeats.
 *
 * Easy to remove after Christmas:
 *   1. Delete this file and `client/src/assets/santa-peek/`.
 *   2. Remove the import and <SantaPeekWave /> line from
 *      `client/src/components/shopping-view/layout.jsx`.
 */
export default function SantaPeekWave() {
  return (
    <div className="spw-anchor" aria-hidden="true">
      <div className="spw-peek-slider">
        <div className="spw-figure">
          {/* Layer 1: Raised waving red mitten (pivots cleanly behind white fur cuff) */}
          <img
            src={santaPeekHandImg}
            alt=""
            className="spw-layer spw-hand-img"
            draggable={false}
          />

          {/* Layer 2: Upper-body Santa (waist/belt up — white cuff hides wrist seam) */}
          <img
            src={santaPeekBodyImg}
            alt=""
            className="spw-layer spw-body-img"
            draggable={false}
          />
        </div>
      </div>

      <style>{`
        .spw-anchor {
          position: fixed;
          right: 0;
          bottom: 0;
          z-index: 35; /* Follows scroll on every section; below navbar/modals/drawers (z-50) */
          width: 138px;
          aspect-ratio: 480 / 573;
          pointer-events: none;
          user-select: none;
          overflow: visible;
        }

        @media (min-width: 640px) {
          .spw-anchor {
            width: 186px;
          }
        }

        @media (min-width: 1024px) {
          .spw-anchor {
            width: 232px;
          }
        }

        @media (min-width: 1280px) {
          .spw-anchor {
            width: 264px;
          }
        }

        /* Only handles smooth horizontal peek-in from right edge & retreat back out.
           Remains completely STILL while Santa waves his hand. */
        .spw-peek-slider {
          width: 100%;
          height: 100%;
          transform: translate3d(106%, 0, 0);
          animation: spw-peek-in-out 11s cubic-bezier(0.32, 0.04, 0.24, 1) infinite;
          will-change: transform;
          filter: drop-shadow(-6px 8px 14px rgba(0, 0, 0, 0.28));
        }

        .spw-figure {
          position: relative;
          width: 100%;
          height: 100%;
        }

        .spw-layer {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: bottom right;
          display: block;
          pointer-events: none;
          user-select: none;
        }

        /* Hand layer rotates independently around the exact wrist center inside white cuff */
        .spw-hand-img {
          z-index: 1;
          transform-origin: 24.44% 37.02%;
          animation: spw-hand-wave 11s ease-in-out infinite;
          will-change: transform;
        }

        /* Body stays completely steady while waving */
        .spw-body-img {
          z-index: 2;
        }

        /* Step 1: Peek in slowly from the right edge (hat/face first, then flush leaning upper body)
           Step 2 & 3: Hold completely steady while smiling & waving independently
           Step 4: Retreat smoothly behind the right edge
           Step 5: Brief pause before repeating */
        @keyframes spw-peek-in-out {
          0%, 4% {
            transform: translate3d(104%, 4px, 0);
          }
          12% {
            transform: translate3d(48%, 2px, 0);
          }
          22% {
            transform: translate3d(0%, 0px, 0);
          }
          74% {
            transform: translate3d(0%, 0px, 0);
          }
          82% {
            transform: translate3d(50%, 2px, 0);
          }
          90%, 100% {
            transform: translate3d(104%, 4px, 0);
          }
        }

        /* Natural side-to-side hand wave (4 smooth waves) — body stays completely stationary */
        @keyframes spw-hand-wave {
          0%, 27% {
            transform: rotate(0deg);
          }
          33% {
            transform: rotate(-12deg);
          }
          39% {
            transform: rotate(12deg);
          }
          45% {
            transform: rotate(-12deg);
          }
          51% {
            transform: rotate(12deg);
          }
          57% {
            transform: rotate(-11deg);
          }
          63% {
            transform: rotate(11deg);
          }
          69% {
            transform: rotate(-5deg);
          }
          75%, 100% {
            transform: rotate(0deg);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .spw-anchor {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
