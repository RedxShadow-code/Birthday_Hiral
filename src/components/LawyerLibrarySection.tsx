import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  type LawyerBookPage,
  resolveFirReport,
  resolveLawyerBooks,
  resolveMainSectionCopy,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { MoltenWaxSeal } from './MoltenWaxSeal';

const LawyerGavelScales3D = lazy(() =>
  import('./LawyerGavelScales3D').then((m) => ({
    default: m.LawyerGavelScales3D,
  }))
);
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  GradCapStickerSvg,
  LawyerWomanStickerSvg,
  PhotoCorners,
  RoseSvg,
  RubberStampSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

type VolumeRenderPage =
  | LawyerBookPage
  | {
      id: string;
      pageNumber: number;
      pageNo: string;
      layout: 'colophon';
      tag: string;
      heading: string;
      subtitle?: string;
      note: string;
      inspectSlotId?: string;
      inspectLabel?: string;
    };

interface VolumeSpread {
  id: string;
  shortLabel: string;
  left: VolumeRenderPage;
  right: VolumeRenderPage;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function VolumeRenderedPage({
  page,
  side,
  volumeLabel,
  bookTitle,
  bookSpineTitle,
  category,
  exhibitCode,
  displayName,
  displayOwner,
  totalPages,
  allowInspect = true,
}: {
  page: VolumeRenderPage;
  side: 'left' | 'right';
  volumeLabel: string;
  bookTitle: string;
  bookSpineTitle: string;
  category: string;
  exhibitCode: string;
  displayName: string;
  displayOwner: string;
  totalPages: number;
  allowInspect?: boolean;
}) {
  const inspect =
    allowInspect && page.inspectSlotId
      ? inspectAttrs({
          tab: 'inside',
          label: page.inspectLabel || `${bookSpineTitle} · Page ${page.pageNo}`,
          insideSlotId: page.inspectSlotId,
          insideCategory: 'chambers',
        })
      : {};

  const paperGradient =
    side === 'left'
      ? 'linear-gradient(90deg, rgba(255,254,250,1) 0%, rgba(252,249,240,1) 88%, rgba(226,219,204,0.65) 100%)'
      : 'linear-gradient(90deg, rgba(226,219,204,0.62) 0%, rgba(254,253,247,1) 12%, rgba(255,254,250,1) 100%)';

  return (
    <div
      {...inspect}
      className="relative h-full p-4 sm:p-6 text-left flex flex-col justify-between gap-3 bg-[#fffefa] text-[#0a0a0a] select-none"
      style={{ backgroundImage: paperGradient }}
    >
      {page.layout === 'gallery-duo' && page.photos ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#0a0a0a]">
              <span className="bg-[#facc15] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase tracking-widest px-2 py-0.5">
                {volumeLabel} · {category}
              </span>
              <span className="font-type text-[9.5px] font-bold uppercase tracking-widest text-[#dc2626]">
                {exhibitCode}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3.5">
              {page.photos.map((ph, idx) => (
                <div
                  key={`${page.id}-ph-${idx}`}
                  {...(allowInspect
                    ? inspectAttrs({
                        tab: 'inside',
                        label: `Chambers Photo · ${ph.label}`,
                        insideSlotId: ph.slotId,
                        insideCategory: 'chambers',
                      })
                    : {})}
                  className="paper-card p-2 bg-[#ffffff] border-2 border-[#0a0a0a] relative"
                  style={{
                    transform: `rotate(${idx % 2 === 0 ? -1.8 : 2}deg)`,
                  }}
                >
                  <i
                    className="paper-tape"
                    style={{ width: 44, marginLeft: -22 }}
                  />
                  <div className="aspect-square bg-[#e4e2dd] border border-[#0a0a0a]/30 flex flex-col items-center justify-center p-1.5 overflow-hidden relative">
                    <PhotoCorners size="sm" variant="crimson" />
                    {ph.imageUrl ? (
                      <img
                        src={ph.imageUrl}
                        alt={ph.label}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <>
                        <div className="w-10 h-10 mb-1">
                          {idx === 0 ? (
                            <SunflowerSvg />
                          ) : (
                            <RoseSvg className="w-10 h-10" />
                          )}
                        </div>
                        <span className="font-type text-[8.5px] text-[#525252] text-center leading-tight line-clamp-2">
                          {ph.caption}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-hand font-bold text-base sm:text-lg text-[#0a0a0a] pt-1 text-center leading-none">
                    {ph.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between tabular-nums">
            <span>{bookSpineTitle}</span>
            <span>
              PAGE {page.pageNo} / {pad2(totalPages)}
            </span>
          </div>
        </div>
      ) : page.layout === 'photo-feature' ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#0a0a0a] mb-3">
              <span className="bg-[#facc15] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5">
                {volumeLabel} · {page.tag}
              </span>
              <span className="font-type text-[9.5px] font-bold uppercase tracking-widest text-[#dc2626]">
                {exhibitCode}
              </span>
            </div>

            <div className="polaroid-frame paper-card pt-2.5 px-2.5 pb-3.5 bg-[#ffffff]">
              <i className="paper-tape" />
              <div className="polaroid-window aspect-[4/3] bg-[#e4e2dd] flex items-center justify-center overflow-hidden relative">
                <PhotoCorners size="sm" variant="crimson" />
                {page.imageUrl ? (
                  <img
                    src={page.imageUrl}
                    alt={page.heading}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-4 text-center flex flex-col items-center">
                    <div className="w-12 h-12 mb-1.5">
                      {page.pageNumber === 1 ? (
                        <SunflowerSvg />
                      ) : (
                        <RoseSvg className="w-12 h-12" />
                      )}
                    </div>
                    <span className="font-type text-[10px] text-[#525252] max-w-[220px] leading-snug">
                      {page.caption || page.heading}
                    </span>
                  </div>
                )}
              </div>
              {page.caption && (
                <p className="font-hand font-bold text-lg sm:text-xl text-[#0a0a0a] pt-2 text-center leading-tight">
                  {page.caption}
                </p>
              )}
            </div>

            <h4 className="font-hand font-bold text-2xl sm:text-3xl text-[#0a0a0a] mt-3 leading-none">
              {page.heading}
            </h4>
            {page.subtitle && (
              <p className="font-type text-[10px] uppercase tracking-wider text-[#525252] mt-1">
                Filed under {page.subtitle}
              </p>
            )}
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between tabular-nums">
            <span>{bookTitle}</span>
            <span>
              PAGE {page.pageNo} / {pad2(totalPages)}
            </span>
          </div>
        </div>
      ) : page.layout === 'written-dossier' ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b-2 border-[#0a0a0a]">
              <span className="font-type text-[10px] uppercase tracking-widest text-[#525252]">
                Filed inside {bookSpineTitle}
              </span>
              <span className="border-2 border-[#dc2626] text-[#dc2626] font-type text-[9.5px] font-bold uppercase px-1.5 py-0.5 tracking-widest -rotate-2">
                {page.tag || 'ON RECORD'}
              </span>
            </div>

            <div className="flex items-start justify-between gap-2 mt-2">
              <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-none text-[#0a0a0a]">
                {page.heading}
              </h3>
              <Sticker3DBadge
                baseRotateDeg={6}
                className="p-1 shrink-0"
                floatAnim={false}
              >
                <LawyerWomanStickerSvg className="w-9 h-9 sm:w-10 sm:h-10" />
              </Sticker3DBadge>
            </div>

            <div className="ruled-paper border border-[#0a0a0a]/25 p-4 mt-3.5">
              <p className="font-hand font-bold text-[1.35rem] sm:text-[1.5rem] leading-[1.32] text-[#0a0a0a]">
                {page.note}
              </p>
            </div>
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between tabular-nums">
            <span>
              Counsel: {displayName} · {displayOwner}
            </span>
            <span>
              PAGE {page.pageNo} / {pad2(totalPages)}
            </span>
          </div>
        </div>
      ) : page.layout === 'custom-page' ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#0a0a0a]/25 mb-2.5">
              <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#dc2626]">
                {page.tag}
              </span>
              <span className="font-type text-[9.5px] uppercase tracking-wider text-[#525252]">
                {volumeLabel}
              </span>
            </div>

            <h4 className="font-hand font-bold text-2xl sm:text-3xl text-[#0a0a0a] leading-none">
              {page.heading}
            </h4>

            {page.imageUrl ? (
              <>
                <div className="polaroid-frame paper-card pt-2 px-2 pb-3 bg-[#ffffff] mt-2.5">
                  <i className="paper-tape" />
                  <div className="polaroid-window aspect-[16/10] bg-[#e4e2dd] flex items-center justify-center overflow-hidden relative">
                    <PhotoCorners size="sm" variant="crimson" />
                    <img
                      src={page.imageUrl}
                      alt={page.heading}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {page.caption && (
                    <p className="font-hand font-bold text-lg text-[#0a0a0a] pt-1.5 text-center leading-tight">
                      {page.caption}
                    </p>
                  )}
                </div>
                <p className="font-hand font-bold text-lg sm:text-xl text-[#404040] mt-2.5 leading-snug">
                  {page.note}
                </p>
              </>
            ) : (
              <>
                <div className="ruled-paper border border-[#0a0a0a]/25 p-4 mt-3">
                  <p className="font-hand font-bold text-[1.3rem] sm:text-[1.45rem] leading-[1.34] text-[#0a0a0a]">
                    {page.note}
                  </p>
                </div>
                {page.caption && (
                  <blockquote className="mt-3 bg-[#fefce8] border border-[#0a0a0a]/25 p-3">
                    <p className="font-hand font-bold text-xl text-[#991b1b] leading-snug">
                      {page.caption}
                    </p>
                  </blockquote>
                )}
              </>
            )}
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between tabular-nums">
            <span>{bookTitle}</span>
            <span>
              PAGE {page.pageNo} / {pad2(totalPages)}
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col justify-between h-full gap-3">
          <div className="my-auto text-center px-3 py-6 border border-[#0a0a0a]/20 bg-[#fefce8]/70">
            <span className="font-type text-[10px] uppercase tracking-[0.2em] text-[#dc2626] font-bold block mb-2">
              {page.tag}
            </span>
            <div className="w-12 h-12 mx-auto mb-2">
              <SchoolOwlMascotSvg className="w-12 h-12" />
            </div>
            <h4 className="font-hand font-bold text-3xl text-[#0a0a0a] leading-none">
              {page.heading}
            </h4>
            {page.subtitle && (
              <p className="font-type text-[10px] uppercase tracking-widest text-[#525252] mt-1.5">
                {page.subtitle}
              </p>
            )}
            <p className="font-hand font-bold text-xl text-[#404040] mt-3 leading-snug">
              {page.note}
            </p>
          </div>
          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
            <span>{volumeLabel} · COLOPHON</span>
            <span>FOR {displayName}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function LawyerLibrarySection({
  insideMedia = {},
  name,
  ownerName,
  onHighlight,
}: {
  insideMedia?: Record<string, InsideMediaEntry>;
  name?: string;
  ownerName?: string;
  onHighlight?: (note: string) => void;
}) {
  const { ref: revealRef, entered } = useSceneReveal<HTMLDivElement>(0.08);
  const books = useMemo(() => resolveLawyerBooks(insideMedia), [insideMedia]);
  const displayName = name?.trim() || CONFIG.NAME;
  const displayOwner = ownerName?.trim() || CONFIG.OWNER_NAME;
  const fir = useMemo(() => resolveFirReport(insideMedia), [insideMedia]);
  const sectionCopy = useMemo(
    () => resolveMainSectionCopy(insideMedia),
    [insideMedia]
  );

  const [activeBookId, setActiveBookId] = useState(books[0]?.id ?? '');
  const [bookPhase, setBookPhase] = useState<'closed' | 'opening' | 'open'>(
    'closed'
  );
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [mobilePageIdx, setMobilePageIdx] = useState(0);
  const [volumeSwapKey, setVolumeSwapKey] = useState(0);
  const [coverTilt, setCoverTilt] = useState({ rx: 3, ry: -8 });

  const [flipState, setFlipState] = useState<{
    fromIdx: number;
    toIdx: number;
    dir: 'next' | 'prev';
  } | null>(null);
  const [mobileFlipState, setMobileFlipState] = useState<{
    fromIdx: number;
    toIdx: number;
    dir: 'next' | 'prev';
  } | null>(null);

  const openTimerRef = useRef<number | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const mobileFlipTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const [bailStamped, setBailStamped] = useState(false);
  const [stampingAnim, setStampingAnim] = useState(false);
  const [mascotToast, setMascotToast] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (mobileFlipTimerRef.current)
        window.clearTimeout(mobileFlipTimerRef.current);
    };
  }, []);

  const activeBook = books.find((b) => b.id === activeBookId) ?? books[0];

  const volumeSpreads = useMemo<VolumeSpread[]>(() => {
    if (!activeBook) return [];
    const pages = activeBook.pages;
    const spreads: VolumeSpread[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      const left = pages[i];
      const right: VolumeRenderPage = pages[i + 1] ?? {
        id: `${activeBook.id}-colophon`,
        pageNumber: pages.length + 1,
        pageNo: pad2(pages.length + 1),
        layout: 'colophon',
        tag: 'CLOSING EX LIBRIS',
        heading: `End of ${activeBook.volume}`,
        subtitle: `${activeBook.title} · ${activeBook.exhibitCode}`,
        note: `Bound permanently inside Counsel’s Chambers for ${displayName}. Turn back or choose another spine on the shelf above.`,
      };
      spreads.push({
        id: `${activeBook.id}-sp-${i}`,
        shortLabel: pages[i + 1]
          ? `pp. ${left.pageNo}–${right.pageNo}`
          : `p. ${left.pageNo}`,
        left,
        right,
      });
    }
    return spreads;
  }, [activeBook, displayName]);

  const activePages = activeBook?.pages ?? [];
  const safeSpreadIdx = Math.min(spreadIdx, Math.max(0, volumeSpreads.length - 1));
  const safeMobileIdx = Math.min(mobilePageIdx, Math.max(0, activePages.length - 1));
  const currentSpread = volumeSpreads[safeSpreadIdx] ?? volumeSpreads[0];
  const currentMobilePage = activePages[safeMobileIdx] ?? activePages[0];

  useEffect(() => {
    if (spreadIdx >= volumeSpreads.length && volumeSpreads.length > 0) {
      setSpreadIdx(0);
    }
    if (mobilePageIdx >= activePages.length && activePages.length > 0) {
      setMobilePageIdx(0);
    }
  }, [spreadIdx, volumeSpreads.length, mobilePageIdx, activePages.length]);

  const triggerOpenBook = (bookOverride?: (typeof books)[number]) => {
    if (bookPhase !== 'closed') return;
    const chosen = bookOverride ?? activeBook;
    if (chosen) {
      onHighlight?.(`Read ${chosen.volume}: ${chosen.title}`);
    }
    soundEngine.playUnlockChime();
    setSpreadIdx(0);
    setMobilePageIdx(0);
    setFlipState(null);
    setMobileFlipState(null);

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setBookPhase('open');
      setVolumeSwapKey((k) => k + 1);
      return;
    }

    setBookPhase('opening');
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(() => {
      setBookPhase('open');
      setVolumeSwapKey((k) => k + 1);
    }, 750);
  };

  const handleCloseVolume = () => {
    soundEngine.playPaperTap();
    setFlipState(null);
    setMobileFlipState(null);
    setBookPhase('closed');
  };

  const handleSelectBook = (id: string) => {
    if (bookPhase === 'opening') return;
    const chosen = books.find((b) => b.id === id);
    setActiveBookId(id);
    setSpreadIdx(0);
    setMobilePageIdx(0);
    setFlipState(null);
    setMobileFlipState(null);

    if (bookPhase === 'closed') {
      triggerOpenBook(chosen);
      return;
    }
    if (chosen) {
      onHighlight?.(`Read ${chosen.volume}: ${chosen.title}`);
    }
    soundEngine.playPaperTap();
    setVolumeSwapKey((k) => k + 1);
  };

  const turnSpread = (nextIdx: number, explicitDir?: 'next' | 'prev') => {
    if (volumeSpreads.length <= 1) return;
    const bounded =
      ((nextIdx % volumeSpreads.length) + volumeSpreads.length) %
      volumeSpreads.length;
    if (bounded === safeSpreadIdx || flipState) return;

    soundEngine.playPaperTap();
    setMobilePageIdx(bounded * 2);

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setSpreadIdx(bounded);
      return;
    }

    const dir: 'next' | 'prev' =
      explicitDir ?? (bounded > safeSpreadIdx ? 'next' : 'prev');
    setFlipState({ fromIdx: safeSpreadIdx, toIdx: bounded, dir });
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    flipTimerRef.current = window.setTimeout(() => {
      setSpreadIdx(bounded);
      setFlipState(null);
    }, 670);
  };

  const turnMobilePage = (nextPageIdx: number, explicitDir?: 'next' | 'prev') => {
    if (activePages.length <= 1) return;
    const bounded =
      ((nextPageIdx % activePages.length) + activePages.length) %
      activePages.length;
    if (bounded === safeMobileIdx || mobileFlipState) return;

    soundEngine.playPaperTap();
    setSpreadIdx(Math.floor(bounded / 2));

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setMobilePageIdx(bounded);
      return;
    }

    const dir: 'next' | 'prev' =
      explicitDir ?? (bounded > safeMobileIdx ? 'next' : 'prev');
    setMobileFlipState({ fromIdx: safeMobileIdx, toIdx: bounded, dir });
    if (mobileFlipTimerRef.current)
      window.clearTimeout(mobileFlipTimerRef.current);
    mobileFlipTimerRef.current = window.setTimeout(() => {
      setMobilePageIdx(bounded);
      setMobileFlipState(null);
    }, 510);
  };

  const handleStampFir = () => {
    soundEngine.playUnlockChime();
    setStampingAnim(true);
    onHighlight?.('Granted Birthday Bail on F.I.R. Docket');
    window.setTimeout(() => {
      setBailStamped(true);
    }, 320);
    window.setTimeout(() => {
      setStampingAnim(false);
    }, 1050);
  };

  const triggerStickerNote = (msg: string) => {
    soundEngine.playPaperTap();
    setMascotToast(msg);
  };

  const baseLeftSpread = flipState
    ? flipState.dir === 'next'
      ? volumeSpreads[flipState.fromIdx]
      : volumeSpreads[flipState.toIdx]
    : currentSpread;
  const baseRightSpread = flipState
    ? flipState.dir === 'next'
      ? volumeSpreads[flipState.toIdx]
      : volumeSpreads[flipState.fromIdx]
    : currentSpread;

  const leafFrontSpread = flipState
    ? flipState.dir === 'next'
      ? volumeSpreads[flipState.fromIdx]
      : volumeSpreads[flipState.toIdx]
    : null;
  const leafBackSpread = flipState
    ? flipState.dir === 'next'
      ? volumeSpreads[flipState.toIdx]
      : volumeSpreads[flipState.fromIdx]
    : null;

  return (
    <section
      className="relative py-20 sm:py-24 px-3.5 sm:px-5 overflow-hidden"
      style={{ background: 'var(--desk)' }}
    >
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto flex flex-col gap-12 scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {/* Section Heading + Scales of Justice + Mascot Stickers */}
        <div
          {...inspectAttrs({
            tab: 'inside',
            label: 'Counsel Chambers Heading & Mascot',
            insideSlotId: 'chambers-header',
            insideCategory: 'chambers',
          })}
          className="text-center flex flex-col items-center gap-3"
        >
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Sticker3DBadge
              baseRotateDeg={-6}
              badgeText="Counsel"
              onClick={() => triggerStickerNote(sectionCopy.chambersMascotToast)}
              label="3D Lawyer Woman mascot sticker"
              className="p-1.5"
            >
              <LawyerWomanStickerSvg className="w-12 h-12" />
            </Sticker3DBadge>
            {entered ? (
              <Suspense
                fallback={
                  <div className="w-[150px] h-[140px]" aria-hidden="true" />
                }
              >
                <LawyerGavelScales3D
                  onGavelStrike={() =>
                    setMascotToast('Order in the birthday court — all wishes granted!')
                  }
                />
              </Suspense>
            ) : (
              <div className="w-[150px] h-[140px]" aria-hidden="true" />
            )}
            <Sticker3DBadge
              baseRotateDeg={6}
              badgeText="A+ Counsel"
              onClick={() =>
                triggerStickerNote('Counsel Sticker: A+ in winning every argument.')
              }
              label="3D A+ gold star school sticker"
              className="p-1.5"
            >
              <APlusStarStickerSvg className="w-11 h-11" />
            </Sticker3DBadge>
            <Sticker3DBadge
              baseRotateDeg={-4}
              onClick={() =>
                triggerStickerNote(
                  'Wise Owl Verdict: Keep shining in every courtroom!'
                )
              }
              label="3D School owl mascot sticker"
              className="p-1.5 hidden sm:inline-flex"
            >
              <SchoolOwlMascotSvg className="w-10 h-10" />
            </Sticker3DBadge>
          </div>

          <span className="font-type text-xs uppercase tracking-[0.16em] text-[#737373] dark:text-[#d4d4d4]">
            {sectionCopy.chambersEyebrow}
          </span>
          <h2 className="font-hand font-bold text-[clamp(2.8rem,10vw,4.6rem)] leading-none text-[#0a0a0a] dark:text-[#fafafa]">
            {sectionCopy.chambersTitle}
          </h2>
          <p className="font-hand font-bold text-2xl text-[#991b1b] dark:text-[#fde047]">
            {sectionCopy.chambersSubtitle}
          </p>

          <div className="paper-card bg-[#fef9c3] border-2 border-[#0a0a0a] px-4 py-1.5 font-hand font-bold text-xl text-[#0a0a0a] anim-treat-pop">
            {mascotToast ?? sectionCopy.chambersMascotToast}
          </div>
        </div>

        {/* PART A: THE 5-VOLUME ARCHITECTURAL BOOKSHELF & PAGE-BY-PAGE HARDCOVER READER */}
        <div className="w-full">
          {/* Warm Chambers Library Cabinet Shelf */}
          <div className="relative bg-[#1b120d] border-[3px] border-[#0a0a0a] pt-6 px-2.5 sm:px-6 pb-0 shadow-[6px_10px_0_rgba(0,0,0,0.28)]">
            {/* Subtle Brass Plinth Label */}
            <div className="flex items-center justify-between gap-2 px-1 pb-4 text-[#fef08a]">
              <span className="font-type text-[9.5px] sm:text-[10px] uppercase tracking-[0.2em] font-bold">
                Chambers Shelf · {books.length} Bound Volumes
              </span>
              <span className="font-type text-[9.5px] uppercase tracking-[0.16em] text-white/75 hidden sm:inline">
                Select any spine to pull &amp; read page by page
              </span>
            </div>

            {/* Upright Bound Book Spines (Single crisp shelf strip on phones & desktop) */}
            <div className="flex items-end justify-start sm:justify-center gap-2 sm:gap-3.5 overflow-x-auto no-scrollbar px-1 pt-5 pb-0">
              {books.map((book, bIdx) => {
                const isSelected = book.id === activeBook.id;
                const bookSlotId = book.id.startsWith('book-custom-')
                  ? book.id
                  : `chambers-msg-${book.id}`;
                const spineHeights = [
                  'h-[186px] sm:h-[224px]',
                  'h-[196px] sm:h-[234px]',
                  'h-[188px] sm:h-[226px]',
                  'h-[200px] sm:h-[238px]',
                  'h-[190px] sm:h-[228px]',
                ];
                return (
                  <button
                    key={book.id}
                    type="button"
                    {...inspectAttrs({
                      tab: 'inside',
                      label: `Book Dossier · ${book.spineTitle}`,
                      insideSlotId: bookSlotId,
                      insideCategory: 'chambers',
                    })}
                    onClick={() => handleSelectBook(book.id)}
                    aria-pressed={isSelected}
                    style={{
                      backgroundColor: book.coverBg,
                      backgroundImage:
                        'linear-gradient(90deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 26%, rgba(0,0,0,0.34) 100%)',
                      transform: isSelected
                        ? 'translateY(-14px)'
                        : 'translateY(0)',
                    }}
                    className={`group shrink-0 relative w-[62px] sm:w-[88px] ${
                      spineHeights[bIdx % spineHeights.length]
                    } border-x-[2.5px] border-t-[2.5px] border-[#0a0a0a] text-white flex flex-col items-center justify-between py-2.5 px-1 cursor-pointer transition-transform duration-200 shadow-[4px_0_10px_rgba(0,0,0,0.45)] ${
                      isSelected
                        ? 'ring-[3px] ring-[#facc15] z-10'
                        : 'hover:-translate-y-2'
                    }`}
                  >
                    {/* Top Raised Leather Band + Volume Stamp */}
                    <div className="w-full space-y-1">
                      <span className="block w-full h-1 bg-[#facc15]/60" />
                      <span
                        className="block w-full py-0.5 text-center font-type text-[9.5px] sm:text-[10px] font-bold tracking-wider border-y border-black/50"
                        style={{
                          backgroundColor: book.accentColor,
                          color: '#0a0a0a',
                        }}
                      >
                        {book.volume}
                      </span>
                    </div>

                    {/* Vertical Engraved Gold Spine Title */}
                    <span
                      className="font-type font-bold text-[10.5px] sm:text-xs tracking-[0.16em] uppercase whitespace-nowrap text-[#fef9c3] drop-shadow-[0_1px_0_rgba(0,0,0,0.7)]"
                      style={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                      }}
                    >
                      {book.spineTitle}
                    </span>

                    {/* Bottom Raised Band + Page Count */}
                    <div className="w-full flex flex-col items-center gap-1">
                      <span className="font-type text-[8.5px] sm:text-[9px] font-bold uppercase tracking-widest text-[#fef08a] tabular-nums">
                        {book.pageCount} PP
                      </span>
                      <span className="block w-full h-1 bg-[#facc15]/60" />
                    </div>
                  </button>
                );
              })}

              {/* Decorative 3D shelf bookend stickers (Desktop) */}
              <div className="hidden md:flex flex-col items-center gap-3 ml-2 pb-2 shrink-0">
                <Sticker3DBadge
                  baseRotateDeg={4}
                  onClick={() =>
                    triggerStickerNote(
                      'Graduation Cap: Future Advocate in the making!'
                    )
                  }
                  label="3D Graduation cap school sticker"
                  className="p-1.5"
                >
                  <GradCapStickerSvg className="w-10 h-10" />
                </Sticker3DBadge>
                <Sticker3DBadge
                  baseRotateDeg={-6}
                  onClick={() =>
                    triggerStickerNote(
                      'Objection overruled — you are stuck with this birthday wish!'
                    )
                  }
                  label="3D Gavel sticker"
                  className="p-1.5"
                >
                  <GavelStickerSvg className="w-10 h-10" />
                </Sticker3DBadge>
              </div>
            </div>
          </div>

          {/* Solid Mahogany & Crimson Bookshelf Ledge */}
          <div className="h-5 w-full bg-[#0a0a0a] border-t-4 border-[#dc2626] shadow-[0_6px_0_rgba(0,0,0,0.24)]" />

          {bookPhase !== 'open' ? (
            /* CLOSED & OPENING 3D HARDCOVER LAW VOLUME STAGE */
            <div className="mt-8 flex flex-col items-center text-center gap-4">
              <span className="font-type text-[11px] uppercase tracking-[0.18em] text-[#737373] dark:text-[#d4d4d4]">
                {activeBook.volume} · {activeBook.pageCount} Bound Pages — Tap hardcover to read
              </span>

              <div
                className="relative py-3 px-2 sm:px-6"
                style={{ perspective: '1650px' }}
                onPointerMove={(e) => {
                  if (bookPhase === 'opening') return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  setCoverTilt({
                    rx: 4 - ny * 12,
                    ry: -10 + nx * 16,
                  });
                }}
                onPointerLeave={() => {
                  if (bookPhase !== 'opening') setCoverTilt({ rx: 3, ry: -8 });
                }}
              >
                <div
                  className="w-[282px] sm:w-[344px] h-[412px] sm:h-[448px] relative mx-auto"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform:
                      bookPhase === 'opening'
                        ? 'rotateX(2deg) rotateY(0deg)'
                        : `rotateX(${coverTilt.rx}deg) rotateY(${coverTilt.ry}deg)`,
                    transition: 'transform 0.28s ease-out',
                  }}
                >
                  {/* Real Page 01 Beneath Hardcover — Revealed as Cover Swings Open */}
                  <div
                    className="absolute inset-y-1.5 inset-x-1 bg-[#fffefa] border-[2.5px] border-[#0a0a0a] overflow-hidden shadow-[10px_16px_26px_rgba(0,0,0,0.3)]"
                    style={{
                      transform: 'translateZ(-12px)',
                    }}
                  >
                    {activePages[0] && (
                      <VolumeRenderedPage
                        page={activePages[0]}
                        side="right"
                        volumeLabel={activeBook.volume}
                        bookTitle={activeBook.title}
                        bookSpineTitle={activeBook.spineTitle}
                        category={activeBook.category}
                        exhibitCode={activeBook.exhibitCode}
                        displayName={displayName}
                        displayOwner={displayOwner}
                        totalPages={activeBook.pageCount}
                        allowInspect={false}
                      />
                    )}
                  </div>

                  {/* Right Stacked 3D Gilded Page Block */}
                  <div
                    aria-hidden="true"
                    className="absolute top-2.5 bottom-2.5 -right-3.5 sm:-right-4 w-4 sm:w-5 bg-[#f5eedc] border-y-2 border-r-2 border-[#0a0a0a]"
                    style={{
                      transform: 'rotateY(78deg) translateZ(-5px)',
                      transformOrigin: 'left center',
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #fffdf5 0 2px, #d6ccb8 2px 3.5px, #facc15 3.5px 4px)',
                    }}
                  />
                  {/* Bottom Stacked Page Block Edge */}
                  <div
                    aria-hidden="true"
                    className="absolute left-4 right-1.5 -bottom-2.5 h-3.5 sm:h-4 bg-[#e8e0cf] border-x-2 border-b-2 border-[#0a0a0a]"
                    style={{
                      transform: 'rotateX(-76deg) translateZ(-5px)',
                      transformOrigin: 'top center',
                      backgroundImage:
                        'repeating-linear-gradient(180deg, #fffdf5 0 2px, #cfc5b0 2px 4px)',
                    }}
                  />
                  {/* Gold-Piped Bookmark Ribbon */}
                  <div
                    aria-hidden="true"
                    className="absolute -bottom-8 right-10 w-5 h-10 bg-[#facc15] border-2 border-[#0a0a0a] shadow-md flex justify-center"
                    style={{
                      clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)',
                      transform: 'translateZ(-7px)',
                    }}
                  >
                    <span className="w-[2px] h-full bg-[#991b1b]/70" />
                  </div>

                  {/* Elevated Front 3D Hardcover Volume */}
                  <button
                    type="button"
                    onClick={() => triggerOpenBook()}
                    disabled={bookPhase === 'opening'}
                    aria-label={`Open ${activeBook.volume} ${activeBook.title}`}
                    className={`group absolute inset-0 w-full h-full text-white border-[3px] border-[#0a0a0a] p-5 sm:p-6 shadow-[12px_16px_0_#0a0a0a] flex flex-col justify-between text-left cursor-pointer overflow-hidden ${
                      bookPhase === 'opening' ? 'book-3d-cover-opening' : ''
                    }`}
                    style={{
                      backgroundColor: activeBook.coverBg,
                      backgroundImage:
                        'radial-gradient(circle at 22% 18%, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0.06) 46%, rgba(0,0,0,0.52) 100%)',
                      backfaceVisibility: 'hidden',
                      transformOrigin: 'left center',
                    }}
                  >
                    {/* Sculpted Bound Leather Spine with Raised Hubs */}
                    <span
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 left-0 w-6 sm:w-7 bg-[#0a0a0a]/55 border-r-2 border-[#0a0a0a] shadow-[inset_-4px_0_8px_rgba(0,0,0,0.5)] flex flex-col justify-evenly items-stretch py-7"
                    >
                      {[0, 1, 2, 3, 4].map((ribIdx) => (
                        <span
                          key={ribIdx}
                          className="block h-2.5 w-full bg-white/10 border-y border-[#facc15]/60 shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
                        />
                      ))}
                    </span>

                    {/* Double Brass Fillet Inner Frame */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 bottom-2.5 left-8 right-2.5 border border-[#facc15]/75"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3.5 bottom-3.5 left-9 right-3.5 border border-[#fde047]/35"
                    />

                    {/* Florentine Corner Filigree */}
                    {[
                      'top-3 left-8.5',
                      'top-3 right-3 rotate-90',
                      'bottom-3 right-3 rotate-180',
                      'bottom-3 left-8.5 -rotate-90',
                    ].map((pos, idx) => (
                      <svg
                        key={idx}
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className={`pointer-events-none absolute w-4 h-4 text-[#facc15] ${pos}`}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path d="M2 14V2h12" />
                        <path d="M2 7c3 0 5-2 5-5" />
                        <circle cx="5.5" cy="5.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    ))}

                    {/* Top Foil Plaque Row */}
                    <div className="pl-7 sm:pl-8 pt-1 flex items-center justify-between gap-2 relative z-10">
                      <span
                        className="font-type text-[9.5px] font-bold uppercase tracking-widest px-2 py-0.5 border border-[#0a0a0a]"
                        style={{
                          backgroundColor: activeBook.accentColor,
                          color: '#0a0a0a',
                        }}
                      >
                        {activeBook.volume}
                      </span>
                      <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#fef08a] border border-[#facc15]/55 px-1.5 py-0.5 bg-black/25 tabular-nums">
                        {activeBook.pageCount} Pages
                      </span>
                    </div>

                    {/* Center Engraved Chambers Seal & Folio Title */}
                    <div className="pl-7 sm:pl-8 pr-1 my-auto relative z-10 flex flex-col items-center text-center gap-2.5">
                      <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-[#facc15] bg-black/45 shadow-[inset_0_0_14px_rgba(0,0,0,0.55),0_4px_12px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-105">
                        <span
                          aria-hidden="true"
                          className="absolute inset-1.5 rounded-full border border-dashed border-[#fde047]/60"
                        />
                        <LawyerWomanStickerSvg className="w-10 h-10 sm:w-12 sm:h-12" />
                      </div>

                      <div className="w-full space-y-1">
                        <div className="flex items-center justify-center gap-2 text-[#facc15]/80">
                          <span className="h-[1px] flex-1 bg-[#facc15]/55" />
                          <span className="font-type text-[8.5px] uppercase tracking-[0.22em] text-[#fef08a]">
                            {activeBook.category}
                          </span>
                          <span className="h-[1px] flex-1 bg-[#facc15]/55" />
                        </div>
                        <h3 className="font-hand font-bold text-3xl sm:text-[2.3rem] leading-[0.95] text-[#fef9c3] drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">
                          {activeBook.title}
                        </h3>
                        <p className="font-type text-[9px] uppercase tracking-[0.18em] text-white/80">
                          {activeBook.exhibitCode}
                        </p>
                      </div>

                      <div className="bg-[#fffefa] text-[#0a0a0a] border border-[#0a0a0a] px-3 py-1 shadow-[2px_2px_0_rgba(0,0,0,0.45)]">
                        <span className="font-type text-[8.5px] font-bold uppercase tracking-[0.18em] block">
                          Counsel · {displayName}
                        </span>
                      </div>
                    </div>

                    {/* Bottom CTA + Wax Seal */}
                    <div className="pl-7 sm:pl-8 pb-1 flex items-center justify-between gap-2 relative z-10">
                      <span className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 py-2 group-hover:bg-[#fde047] shadow-[2px_3px_0_#0a0a0a]">
                        {bookPhase === 'opening' ? 'Opening…' : 'Open Volume →'}
                      </span>
                      <MoltenWaxSeal
                        text={activeBook.volume}
                        locked
                        size="sm"
                        variant="gold"
                        pouring
                      />
                    </div>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* OPENED MULTI-PAGE VOLUME READER (Desktop 2-Page 3D Spread + Mobile Swipe Single Page) */
            <div
              key={`${activeBook.id}-${volumeSwapKey}`}
              className="mt-6 book-spread-unfold"
            >
              {/* Top Control Bar Above Open Volume */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 px-1">
                <div className="text-left">
                  <span className="font-type text-[10px] uppercase tracking-[0.18em] text-[#dc2626] dark:text-[#fde047] font-bold block">
                    {activeBook.volume} · {activeBook.category}
                  </span>
                  <h3 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-[#0a0a0a] dark:text-[#fafafa]">
                    {activeBook.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="hidden md:inline font-type text-[10.5px] uppercase tracking-widest text-[#525252] dark:text-[#d4d4d4] mr-1 tabular-nums">
                    {currentSpread
                      ? `${currentSpread.shortLabel} / ${pad2(activeBook.pageCount)}`
                      : ''}
                  </span>
                  <span className="md:hidden font-type text-[10.5px] uppercase tracking-widest text-[#525252] dark:text-[#d4d4d4] mr-1 tabular-nums">
                    Page {pad2(safeMobileIdx + 1)} / {pad2(activePages.length)}
                  </span>
                  <button
                    type="button"
                    onClick={handleCloseVolume}
                    className="bg-[#0a0a0a] text-white font-type text-[10px] font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
                  >
                    Close Volume ✕
                  </button>
                </div>
              </div>

              {/* Page-Jump Strip (Scrollable on Phones) */}
              {volumeSpreads.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 no-scrollbar">
                  {volumeSpreads.map((sp, idx) => (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={!!flipState || !!mobileFlipState}
                      onClick={() => {
                        if (window.innerWidth >= 768) {
                          turnSpread(idx);
                        } else {
                          turnMobilePage(idx * 2);
                        }
                      }}
                      className={`shrink-0 whitespace-nowrap font-type text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 border-2 border-[#0a0a0a] cursor-pointer min-h-[38px] tabular-nums ${
                        idx === safeSpreadIdx
                          ? 'bg-[#facc15] text-[#0a0a0a] font-bold'
                          : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
                      }`}
                    >
                      {sp.shortLabel}
                    </button>
                  ))}
                </div>
              )}

              {/* HARDCOVER BOOK STAGE */}
              <div className="relative pb-4" style={{ perspective: '2200px' }}>
                <div
                  className="relative p-2 sm:p-3.5 md:px-6 md:py-5 border-[3px] border-[#0a0a0a] shadow-[6px_10px_0_rgba(0,0,0,0.35),0_18px_34px_rgba(0,0,0,0.24)]"
                  style={{ backgroundColor: activeBook.coverBg }}
                >
                  {/* Stacked Page Thickness Ridges (Desktop) */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-4 bottom-4 left-2 w-4 border-y-2 border-l-2 border-[#0a0a0a]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #e7e4dc 0 2px, #fffefa 2px 4px)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-4 bottom-4 right-2 w-4 border-y-2 border-r-2 border-[#0a0a0a]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #fffefa 0 2px, #e7e4dc 2px 4px)',
                    }}
                  />

                  {/* DESKTOP TWO-PAGE SPREAD (md+) */}
                  {currentSpread && (
                    <div
                      className="hidden md:grid md:grid-cols-2 bg-[#fffefa] border-2 border-[#0a0a0a] relative min-h-[520px]"
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                      {/* Spine Gutter Shadow */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-8 pointer-events-none z-20"
                        style={{
                          background:
                            'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.16) 44%, rgba(0,0,0,0.34) 50%, rgba(0,0,0,0.16) 56%, rgba(0,0,0,0) 100%)',
                        }}
                      />

                      {/* Left Base Sheet */}
                      <div className="relative border-r border-dashed border-[#0a0a0a]/20 overflow-hidden">
                        <VolumeRenderedPage
                          page={baseLeftSpread.left}
                          side="left"
                          volumeLabel={activeBook.volume}
                          bookTitle={activeBook.title}
                          bookSpineTitle={activeBook.spineTitle}
                          category={activeBook.category}
                          exhibitCode={activeBook.exhibitCode}
                          displayName={displayName}
                          displayOwner={displayOwner}
                          totalPages={activeBook.pageCount}
                        />
                        {!flipState && volumeSpreads.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              turnSpread(
                                (safeSpreadIdx - 1 + volumeSpreads.length) %
                                  volumeSpreads.length,
                                'prev'
                              )
                            }
                            aria-label="Turn to previous spread"
                            className="group absolute bottom-0 left-0 z-20 w-14 h-14 cursor-pointer border-0 bg-transparent p-0"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute bottom-0 left-0 w-0 h-0 border-b-[42px] border-r-[42px] border-b-[#facc15] border-r-transparent transition-all duration-200 group-hover:border-b-[52px] group-hover:border-r-[52px]"
                            />
                            <span className="absolute bottom-1.5 left-1.5 font-type text-[11px] font-bold text-[#0a0a0a]">
                              ←
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Right Base Sheet */}
                      <div className="relative overflow-hidden">
                        <VolumeRenderedPage
                          page={baseRightSpread.right}
                          side="right"
                          volumeLabel={activeBook.volume}
                          bookTitle={activeBook.title}
                          bookSpineTitle={activeBook.spineTitle}
                          category={activeBook.category}
                          exhibitCode={activeBook.exhibitCode}
                          displayName={displayName}
                          displayOwner={displayOwner}
                          totalPages={activeBook.pageCount}
                        />
                        {!flipState && volumeSpreads.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              turnSpread(
                                (safeSpreadIdx + 1) % volumeSpreads.length,
                                'next'
                              )
                            }
                            aria-label="Turn to next spread"
                            className="group absolute bottom-0 right-0 z-20 w-14 h-14 cursor-pointer border-0 bg-transparent p-0"
                          >
                            <span
                              aria-hidden="true"
                              className="absolute bottom-0 right-0 w-0 h-0 border-b-[42px] border-l-[42px] border-b-[#facc15] border-l-transparent transition-all duration-200 group-hover:border-b-[52px] group-hover:border-l-[52px]"
                            />
                            <span className="absolute bottom-1.5 right-1.5 font-type text-[11px] font-bold text-[#0a0a0a]">
                              →
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Sweeping Shadow During Turn */}
                      {flipState && (
                        <div
                          aria-hidden="true"
                          className="book-page-curl-shadow absolute inset-0 pointer-events-none z-20 bg-gradient-to-r from-black/25 via-transparent to-black/25"
                        />
                      )}

                      {/* Double-Sided 3D Turning Leaf */}
                      {flipState && leafFrontSpread && leafBackSpread && (
                        <div
                          className={`absolute top-0 bottom-0 left-1/2 w-1/2 z-30 pointer-events-none ${
                            flipState.dir === 'next'
                              ? 'book-leaf-flip-next'
                              : 'book-leaf-flip-prev'
                          }`}
                          style={{
                            transformOrigin: 'left center',
                            transformStyle: 'preserve-3d',
                          }}
                        >
                          <div
                            className="absolute inset-0 border-l border-[#0a0a0a]/25 shadow-[-8px_4px_22px_rgba(0,0,0,0.28)] overflow-hidden"
                            style={{
                              backfaceVisibility: 'hidden',
                              transform: 'rotateY(0deg)',
                            }}
                          >
                            <VolumeRenderedPage
                              page={leafFrontSpread.right}
                              side="right"
                              volumeLabel={activeBook.volume}
                              bookTitle={activeBook.title}
                              bookSpineTitle={activeBook.spineTitle}
                              category={activeBook.category}
                              exhibitCode={activeBook.exhibitCode}
                              displayName={displayName}
                              displayOwner={displayOwner}
                              totalPages={activeBook.pageCount}
                              allowInspect={false}
                            />
                          </div>
                          <div
                            className="absolute inset-0 border-r border-[#0a0a0a]/25 shadow-[8px_4px_22px_rgba(0,0,0,0.28)] overflow-hidden"
                            style={{
                              backfaceVisibility: 'hidden',
                              transform: 'rotateY(180deg)',
                            }}
                          >
                            <VolumeRenderedPage
                              page={leafBackSpread.left}
                              side="left"
                              volumeLabel={activeBook.volume}
                              bookTitle={activeBook.title}
                              bookSpineTitle={activeBook.spineTitle}
                              category={activeBook.category}
                              exhibitCode={activeBook.exhibitCode}
                              displayName={displayName}
                              displayOwner={displayOwner}
                              totalPages={activeBook.pageCount}
                              allowInspect={false}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* PHONE SINGLE-PAGE SWIPEABLE READER (< md) */}
                  {currentMobilePage && (
                    <div
                      className="md:hidden relative bg-[#fffefa] border-2 border-[#0a0a0a] min-h-[430px] overflow-hidden"
                      style={{
                        perspective: '1300px',
                        touchAction: 'pan-y',
                      }}
                      onPointerDown={(e) => {
                        swipeStartRef.current = { x: e.clientX, y: e.clientY };
                      }}
                      onPointerUp={(e) => {
                        const start = swipeStartRef.current;
                        swipeStartRef.current = null;
                        if (!start || mobileFlipState) return;
                        const dx = e.clientX - start.x;
                        const dy = e.clientY - start.y;
                        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
                          if (dx < 0) {
                            turnMobilePage(
                              (safeMobileIdx + 1) % activePages.length,
                              'next'
                            );
                          } else {
                            turnMobilePage(
                              (safeMobileIdx - 1 + activePages.length) %
                                activePages.length,
                              'prev'
                            );
                          }
                        }
                      }}
                    >
                      {/* Spine Crease on Left Edge */}
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-0 w-3.5 pointer-events-none z-20"
                        style={{
                          background:
                            'linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.06) 60%, rgba(0,0,0,0) 100%)',
                        }}
                      />

                      <div className="relative pl-1 min-h-[430px]">
                        <VolumeRenderedPage
                          page={
                            (mobileFlipState
                              ? mobileFlipState.dir === 'next'
                                ? activePages[mobileFlipState.toIdx]
                                : activePages[mobileFlipState.fromIdx]
                              : currentMobilePage) || currentMobilePage
                          }
                          side="right"
                          volumeLabel={activeBook.volume}
                          bookTitle={activeBook.title}
                          bookSpineTitle={activeBook.spineTitle}
                          category={activeBook.category}
                          exhibitCode={activeBook.exhibitCode}
                          displayName={displayName}
                          displayOwner={displayOwner}
                          totalPages={activeBook.pageCount}
                        />
                      </div>

                      {mobileFlipState && (
                        <div
                          className={`absolute inset-0 z-30 pointer-events-none pl-1 bg-[#fffefa] shadow-[10px_0_24px_rgba(0,0,0,0.26)] ${
                            mobileFlipState.dir === 'next'
                              ? 'book-mobile-leaf-next'
                              : 'book-mobile-leaf-prev'
                          }`}
                        >
                          <VolumeRenderedPage
                            page={
                              (mobileFlipState.dir === 'next'
                                ? activePages[mobileFlipState.fromIdx]
                                : activePages[mobileFlipState.toIdx]) ||
                              currentMobilePage
                            }
                            side="right"
                            volumeLabel={activeBook.volume}
                            bookTitle={activeBook.title}
                            bookSpineTitle={activeBook.spineTitle}
                            category={activeBook.category}
                            exhibitCode={activeBook.exhibitCode}
                            displayName={displayName}
                            displayOwner={displayOwner}
                            totalPages={activeBook.pageCount}
                            allowInspect={false}
                          />
                        </div>
                      )}

                      {!mobileFlipState && activePages.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            turnMobilePage(
                              (safeMobileIdx + 1) % activePages.length,
                              'next'
                            )
                          }
                          aria-label="Turn to next page"
                          className="group absolute bottom-0 right-0 z-20 w-12 h-12 cursor-pointer border-0 bg-transparent p-0"
                        >
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0 right-0 w-0 h-0 border-b-[38px] border-l-[38px] border-b-[#facc15] border-l-transparent"
                          />
                          <span className="absolute bottom-1 right-1 font-type text-[10px] font-bold text-[#0a0a0a]">
                            →
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Navigation Controls */}
              {volumeSpreads.length > 1 && (
                <div className="hidden md:flex items-center justify-between gap-4 mt-2">
                  <button
                    type="button"
                    disabled={!!flipState}
                    onClick={() =>
                      turnSpread(
                        (safeSpreadIdx - 1 + volumeSpreads.length) %
                          volumeSpreads.length,
                        'prev'
                      )
                    }
                    className="paper-card bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] disabled:opacity-50"
                  >
                    ← Previous pages
                  </button>
                  <span className="font-type text-xs uppercase tracking-widest text-[#525252] dark:text-[#d4d4d4] tabular-nums">
                    {flipState
                      ? 'Turning pages…'
                      : `${activeBook.volume} · ${currentSpread?.shortLabel} of ${pad2(activeBook.pageCount)}`}
                  </span>
                  <button
                    type="button"
                    disabled={!!flipState}
                    onClick={() =>
                      turnSpread((safeSpreadIdx + 1) % volumeSpreads.length, 'next')
                    }
                    className="paper-card bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
                  >
                    Turn page →
                  </button>
                </div>
              )}

              {/* Phone Thumb-Zone Controls (< md) */}
              {activePages.length > 1 && (
                <div className="md:hidden flex flex-col gap-2 mt-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={!!mobileFlipState}
                      onClick={() =>
                        turnMobilePage(
                          (safeMobileIdx - 1 + activePages.length) %
                            activePages.length,
                          'prev'
                        )
                      }
                      className="bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3 py-3 cursor-pointer min-h-[46px] disabled:opacity-50"
                    >
                      ← Prev Page
                    </button>
                    <button
                      type="button"
                      disabled={!!mobileFlipState}
                      onClick={() =>
                        turnMobilePage(
                          (safeMobileIdx + 1) % activePages.length,
                          'next'
                        )
                      }
                      className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3 py-3 cursor-pointer min-h-[46px] shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
                    >
                      Next Page →
                    </button>
                  </div>
                  <p className="font-type text-[10px] uppercase tracking-widest text-[#737373] dark:text-[#d4d4d4] text-center tabular-nums">
                    Page {pad2(safeMobileIdx + 1)} of {pad2(activePages.length)} · Swipe or tap buttons
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* PART B: PLAYFUL F.I.R. (FIRST INFORMATION REPORT) */}
        <div className="max-w-2xl w-full mx-auto relative">
          <div
            {...inspectAttrs({
              tab: 'inside',
              label: 'Counsel F.I.R. Docket & Bail',
              insideSlotId: 'fir-header',
              insideCategory: 'legal_fir',
            })}
            className="paper-card-strong ruled-paper border-[3px] border-[#0a0a0a] p-6 sm:p-8 text-left text-[#0a0a0a] relative"
            style={{ transform: 'rotate(-0.5deg)' }}
          >
            <i className="paper-tape" />

            {/* Top Official Header */}
            <div className="border-b-[3px] border-[#0a0a0a] pb-3 mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="bg-[#dc2626] text-white font-type text-[11px] font-bold uppercase tracking-[0.18em] px-2 py-0.5">
                  FIRST INFORMATION REPORT
                </span>
                <h3 className="font-hand font-bold text-4xl leading-none mt-1.5 text-[#0a0a0a]">
                  {fir.firNo}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <GavelStickerSvg className="w-11 h-11" />
                <div className="text-right font-type text-[10px] uppercase tracking-wider text-[#525252]">
                  <div>{fir.station}</div>
                  <div className="font-bold text-[#0a0a0a]">{fir.dateFiled}</div>
                </div>
              </div>
            </div>

            {/* Parties */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#fefce8] border-2 border-[#0a0a0a] p-3 mb-4 font-type text-xs">
              <div>
                <span className="text-[#737373] uppercase block text-[10px]">
                  Accused (Birthday Star)
                </span>
                <strong className="text-sm text-[#0a0a0a]">{displayName}</strong>
              </div>
              <div>
                <span className="text-[#737373] uppercase block text-[10px]">
                  Complainant
                </span>
                <strong className="text-sm text-[#0a0a0a]">{fir.complainant}</strong>
              </div>
            </div>

            {/* Sections / Charges */}
            <div className="space-y-3 mb-5">
              <span className="font-type text-[11px] font-bold uppercase tracking-[0.15em] text-[#dc2626] block">
                Sections &amp; Offences Reported:
              </span>
              {fir.charges.map((ch, idx) => (
                <div
                  key={`${ch.section}-${idx}`}
                  {...inspectAttrs({
                    tab: 'inside',
                    label: `F.I.R. Count #${idx + 1} · ${ch.section}`,
                    insideSlotId:
                      idx < CONFIG.FIR_REPORT.charges.length
                        ? `fir-charge-${idx}`
                        : undefined,
                    insideCategory: 'legal_fir',
                  })}
                  className="border-l-4 border-[#0a0a0a] pl-3 py-0.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-type text-xs font-bold uppercase text-[#0a0a0a]">
                      {ch.section}
                    </span>
                    {ch.tag && (
                      <span className="bg-[#facc15] border border-[#0a0a0a] px-1.5 py-0.5 font-type text-[9px] font-bold uppercase text-[#0a0a0a]">
                        {ch.tag}
                      </span>
                    )}
                  </div>
                  <p className="font-hand font-bold text-2xl leading-tight text-[#262626]">
                    {ch.offence}
                  </p>
                </div>
              ))}
            </div>

            {/* Bail Condition & Officer Note */}
            <div className="bg-[#facc15] border-2 border-[#0a0a0a] p-3.5 mb-5">
              <span className="font-type text-[10px] font-bold uppercase tracking-widest text-[#0a0a0a] block">
                Mandatory Bail Condition:
              </span>
              <p className="font-hand font-bold text-2xl leading-snug text-[#0a0a0a] mt-0.5">
                {fir.bailCondition}
              </p>
            </div>

            <p className="font-hand font-bold text-xl text-[#525252] mb-5">
              {fir.officerNote}
            </p>

            {/* Interactive Stamp Action */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t-2 border-dashed border-[#0a0a0a]/30 relative">
              {!bailStamped ? (
                <button
                  type="button"
                  onClick={handleStampFir}
                  className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-5 py-2.5 cursor-pointer min-h-[44px] shadow-[3px_3px_0_#0a0a0a]"
                >
                  Stamp: Grant Birthday Bail
                </button>
              ) : (
                <div className="anim-stamp-slam inline-block border-[4px] border-[#dc2626] text-[#dc2626] bg-[#fffefa]/90 font-type font-bold text-xs sm:text-sm uppercase tracking-widest px-3 py-1.5 -rotate-3">
                  BAIL GRANTED · HAPPY BIRTHDAY!
                </div>
              )}

              <span className="font-type text-[11px] uppercase tracking-wider text-[#525252]">
                Signed: Duty Magistrate
              </span>

              {stampingAnim && (
                <div className="anim-rubber-stamp absolute left-24 -top-6 pointer-events-none z-20">
                  <RubberStampSvg className="w-16 h-16" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
