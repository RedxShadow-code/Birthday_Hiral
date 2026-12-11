import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import type { FilmSceneId } from '../lib/filmExperience';

export type SceneTransitionStyle = 'stitch' | 'iris';

export function ScrollConnectedScene({
  sceneId,
  anchorId,
  prevBg,
  bridgeBg,
  stitchColor = '#facc15',
  transitionStyle = 'stitch',
  children,
}: {
  sceneId: FilmSceneId;
  anchorId: string;
  prevBg?: string;
  bridgeBg?: string;
  stitchColor?: string;
  transitionStyle?: SceneTransitionStyle;
  children: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  // Entry choreography as the top of this chapter glides into the viewport
  const { scrollYProgress: enterProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.96', 'start 0.35'],
  });
  const smoothEnter = useSpring(enterProgress, {
    stiffness: 175,
    damping: 30,
    mass: 0.25,
  });

  // Continuous progress through the scene for the gliding stitch needle
  const { scrollYProgress: travelProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const smoothTravel = useSpring(travelProgress, {
    stiffness: 150,
    damping: 30,
    mass: 0.28,
  });

  const sceneY = useTransform(smoothEnter, [0, 1], [14, 0]);
  const sceneOpacity = useTransform(smoothEnter, [0, 0.55, 1], [0.94, 0.98, 1]);

  const needleX = useTransform(smoothTravel, [0, 1], ['-16px', 'calc(100vw + 16px)']);
  const waveShift = useTransform(smoothTravel, [0, 1], [-12, 12]);

  // Sticky scenes (like the pinned prologue) must never have CSS transform/clip-path
  // on ancestor wrappers or position:sticky will stutter or lose pin stability.
  const isStickyScene = sceneId === 'prologue';

  return (
    <div
      id={anchorId}
      data-film-scene={sceneId}
      ref={containerRef}
      style={bridgeBg ? { backgroundColor: bridgeBg } : undefined}
      className="relative overflow-x-clip scroll-mt-4"
    >
      {/* Seamless Organic Hand-Stitched Seam linking previous chapter */}
      {prevBg && bridgeBg && (
        <div
          aria-hidden="true"
          className="relative h-10 sm:h-12 w-full overflow-hidden pointer-events-none select-none"
          style={{ backgroundColor: prevBg }}
        >
          <motion.svg
            viewBox="0 0 1440 60"
            preserveAspectRatio="none"
            className="absolute inset-0 w-[104%] -left-[2%] h-full block"
            style={prefersReduced ? undefined : { x: waveShift }}
          >
            <path
              d="M0,30 C180,6 360,54 540,28 C720,4 900,52 1080,26 C1260,4 1380,38 1440,26 L1440,60 L0,60 Z"
              fill={bridgeBg}
            />
            <path
              d="M0,30 C180,6 360,54 540,28 C720,4 900,52 1080,26 C1260,4 1380,38 1440,26"
              fill="none"
              stroke={stitchColor}
              strokeWidth="2.5"
              strokeDasharray={transitionStyle === 'iris' ? '6 10' : '10 8'}
              strokeLinecap="round"
            />
          </motion.svg>

          {/* Gliding Stitch Knot travelling smoothly via GPU transform with vertical scroll */}
          {!prefersReduced && (
            <motion.span
              className="absolute left-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-[#0a0a0a] shadow-[0_0_10px_rgba(250,204,21,0.75)] will-change-transform"
              style={{
                x: needleX,
                backgroundColor: stitchColor,
              }}
            />
          )}
        </div>
      )}

      {/* Smooth GPU entrance staging (sticky scenes remain untouched to preserve sticky pinning) */}
      {prefersReduced || sceneId === 'hero' || isStickyScene ? (
        <div>{children}</div>
      ) : (
        <motion.div
          style={{
            y: sceneY,
            opacity: sceneOpacity,
          }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

