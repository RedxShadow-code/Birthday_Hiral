import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { inspectAttrs } from '../lib/adminInspect';
import {
  type InsideMediaEntry,
  resolveMagazineIssue,
} from '../lib/insideMedia';
import { soundEngine } from '../lib/sound';
import { useSceneReveal } from '../lib/useSceneReveal';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import {
  APlusStarStickerSvg,
  GavelStickerSvg,
  GradCapStickerSvg,
  LawyerWomanStickerSvg,
  PhotoCorners,
  RoseSvg,
  SchoolOwlMascotSvg,
  SunflowerSvg,
} from './PaperMotifs';
import { Sticker3DBadge } from './Sticker3DBadge';

type StickerKind =
  | 'sunflower'
  | 'rose'
  | 'star'
  | 'gavel'
  | 'owl'
  | 'cap'
  | 'counsel';

function BookSticker({ kind }: { kind?: StickerKind }) {
  switch (kind) {
    case 'counsel':
      return <LawyerWomanStickerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'sunflower':
      return <SunflowerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'rose':
      return <RoseSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'star':
      return <APlusStarStickerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'gavel':
      return <GavelStickerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'owl':
      return <SchoolOwlMascotSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    case 'cap':
      return <GradCapStickerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
    default:
      return <SunflowerSvg className="w-9 h-9 sm:w-11 sm:h-11" />;
  }
}

interface UnifiedBookPageData {
  id: string;
  pageNo: string;
  layout: 'editorial-intro' | 'cover-portrait' | 'photo-note' | 'editorial-note';
  sticker?: StickerKind;
  tag: string;
  heading: string;
  subtitle?: string;
  imageUrl?: string;
  caption?: string;
  note: string;
  pullQuote?: string;
  quoteAuthor?: string;
  inspectTarget?: {
    label: string;
    insideSlotId: string;
  };
}

interface UnifiedBookSpread {
  id: string;
  shortLabel: string;
  left: UnifiedBookPageData;
  right: UnifiedBookPageData;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function RenderedBookPage({
  page,
  side,
  issueNo,
  issueTitle,
  displayName,
  allowInspect = true,
}: {
  page: UnifiedBookPageData;
  side: 'left' | 'right';
  issueNo: string;
  issueTitle: string;
  displayName: string;
  allowInspect?: boolean;
}) {
  const inspect =
    allowInspect && page.inspectTarget
      ? inspectAttrs({
          tab: 'inside',
          label: page.inspectTarget.label,
          insideSlotId: page.inspectTarget.insideSlotId,
          insideCategory: 'magazine',
        })
      : {};

  const paperGradient =
    side === 'left'
      ? 'linear-gradient(90deg, rgba(255,254,250,1) 0%, rgba(252,249,240,1) 88%, rgba(226,219,204,0.65) 100%)'
      : 'linear-gradient(90deg, rgba(226,219,204,0.62) 0%, rgba(254,253,247,1) 12%, rgba(255,254,250,1) 100%)';

  return (
    <div
      {...inspect}
      className="relative h-full p-4 sm:p-6 text-left flex flex-col justify-between gap-3.5 bg-[#fffefa] select-none"
      style={{ backgroundImage: paperGradient }}
    >
      {page.layout === 'editorial-intro' ? (
        <div className="flex flex-col justify-between h-full gap-3.5">
          <div>
            <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#0a0a0a]">
              <span className="font-type text-[10px] font-bold uppercase tracking-[0.18em] text-[#dc2626]">
                {issueNo} · EX LIBRIS
              </span>
              <span className="font-type text-[10px] uppercase tracking-wider text-[#525252]">
                FOR {displayName}
              </span>
            </div>

            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <h3 className="font-hand font-bold text-3xl sm:text-4xl leading-[0.95] text-[#0a0a0a]">
                  {issueTitle}
                </h3>
                {page.subtitle && (
                  <p className="font-type text-[10.5px] uppercase tracking-[0.13em] text-[#525252] mt-1.5">
                    {page.subtitle}
                  </p>
                )}
              </div>
              <Sticker3DBadge
                baseRotateDeg={-6}
                className="p-1 shrink-0"
                floatAnim={false}
              >
                <BookSticker kind={page.sticker ?? 'counsel'} />
              </Sticker3DBadge>
            </div>

            <div className="mt-4 ruled-paper border border-[#0a0a0a]/20 p-3.5 sm:p-4">
              <span className="font-type text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#dc2626] block mb-1">
                {page.tag}
              </span>
              <p className="font-hand font-bold text-[1.35rem] sm:text-[1.45rem] leading-[1.3] text-[#0a0a0a]">
                {page.note}
              </p>
            </div>

            {page.pullQuote && (
              <blockquote className="mt-4 bg-[#fefce8] border border-[#0a0a0a]/25 p-3.5">
                <p className="font-hand font-bold text-xl sm:text-2xl leading-snug text-[#991b1b]">
                  {page.pullQuote}
                </p>
                {page.quoteAuthor && (
                  <footer className="font-type text-[10px] uppercase tracking-widest text-[#525252] mt-1.5">
                    — {page.quoteAuthor}
                  </footer>
                )}
              </blockquote>
            )}
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
            <span>{issueTitle}</span>
            <span>PAGE {page.pageNo}</span>
          </div>
        </div>
      ) : page.layout === 'cover-portrait' ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-type text-[10.5px] font-bold uppercase tracking-widest text-[#dc2626]">
                {page.tag}
              </span>
              <Sticker3DBadge baseRotateDeg={6} className="p-1" floatAnim={false}>
                <BookSticker kind={page.sticker ?? 'star'} />
              </Sticker3DBadge>
            </div>

            <div className="polaroid-frame paper-card pt-2.5 px-2.5 pb-3.5 bg-[#ffffff]">
              <i className="paper-tape" />
              <div className="polaroid-window aspect-[4/4.3] sm:aspect-[4/4.5] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
                <PhotoCorners size="sm" variant="crimson" />
                {page.imageUrl ? (
                  <img
                    src={page.imageUrl}
                    alt={page.caption || page.heading}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-4 text-center flex flex-col items-center">
                    <div className="w-16 h-16 mb-2">
                      <SunflowerSvg />
                    </div>
                    <span className="font-type text-[10.5px] uppercase tracking-wider text-[#525252]">
                      {page.caption}
                    </span>
                  </div>
                )}
              </div>
              {page.caption && (
                <p className="font-hand font-bold text-xl text-[#0a0a0a] pt-2 text-center leading-tight">
                  {page.caption}
                </p>
              )}
            </div>

            <h4 className="font-hand font-bold text-2xl sm:text-3xl text-[#0a0a0a] mt-3 leading-none">
              {page.heading}
            </h4>
            {page.note && (
              <p className="font-hand font-bold text-lg sm:text-xl text-[#404040] mt-1 leading-snug">
                {page.note}
              </p>
            )}
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
            <span>PAGE {page.pageNo}</span>
            <span>FOR {displayName}</span>
          </div>
        </div>
      ) : page.layout === 'photo-note' ? (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-type text-[10.5px] font-bold uppercase tracking-widest text-[#dc2626]">
                {page.tag}
              </span>
              <Sticker3DBadge baseRotateDeg={-5} className="p-1" floatAnim={false}>
                <BookSticker kind={page.sticker} />
              </Sticker3DBadge>
            </div>

            <div className="polaroid-frame paper-card pt-2.5 px-2.5 pb-3.5 bg-[#ffffff]">
              <i className="paper-tape" />
              <div className="polaroid-window aspect-[4/3] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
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
                      <SunflowerSvg />
                    </div>
                    <span className="font-type text-[10.5px] text-[#525252]">
                      {page.caption || page.heading}
                    </span>
                  </div>
                )}
              </div>
              {page.caption && (
                <p className="font-hand font-bold text-lg sm:text-xl text-[#0a0a0a] pt-1.5 text-center leading-tight">
                  {page.caption}
                </p>
              )}
            </div>

            <h4 className="font-hand font-bold text-2xl sm:text-3xl text-[#0a0a0a] mt-3 leading-none">
              {page.heading}
            </h4>
            <p className="font-hand font-bold text-lg sm:text-xl text-[#404040] mt-1.5 leading-snug">
              {page.note}
            </p>
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
            <span>{issueTitle}</span>
            <span>PAGE {page.pageNo}</span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col justify-between h-full gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="font-type text-[10.5px] font-bold uppercase tracking-widest text-[#dc2626]">
                {page.tag}
              </span>
              <Sticker3DBadge baseRotateDeg={6} className="p-1" floatAnim={false}>
                <BookSticker kind={page.sticker} />
              </Sticker3DBadge>
            </div>

            <h4 className="font-hand font-bold text-2xl sm:text-3xl text-[#0a0a0a] leading-none">
              {page.heading}
            </h4>

            <div className="ruled-paper border border-[#0a0a0a]/20 p-3.5 mt-2.5">
              <p className="font-hand font-bold text-[1.3rem] sm:text-[1.45rem] leading-[1.3] text-[#0a0a0a]">
                {page.note}
              </p>
            </div>

            <div className="polaroid-frame paper-card pt-2 px-2 pb-3 bg-[#ffffff] mt-3">
              <div className="polaroid-window aspect-[16/9] bg-[#e4e2dd] flex items-center justify-center overflow-hidden">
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
                  <div className="p-3 text-center flex flex-col items-center">
                    <RoseSvg className="w-10 h-10 mb-1" />
                    <span className="font-type text-[10.5px] text-[#525252]">
                      {page.caption || page.heading}
                    </span>
                  </div>
                )}
              </div>
              {page.caption && (
                <p className="font-hand font-bold text-lg text-[#0a0a0a] pt-1.5 text-center leading-tight">
                  {page.caption}
                </p>
              )}
            </div>
          </div>

          <div className="font-type text-[10px] uppercase tracking-widest text-[#737373] pt-2 border-t border-[#0a0a0a]/15 flex justify-between">
            <span>PAGE {page.pageNo}</span>
            <span>FOR {displayName}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function MagazineSection({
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
  const issue = useMemo(() => resolveMagazineIssue(insideMedia), [insideMedia]);
  const displayName = name?.trim() || CONFIG.NAME;
  const displayOwner = ownerName?.trim() || CONFIG.OWNER_NAME;

  // Build unified book spreads containing EVERYTHING (Editorial Masthead, Cover Portrait, Book Spreads, and Print Archive pages)
  const allSpreads = useMemo<UnifiedBookSpread[]>(() => {
    const list: UnifiedBookSpread[] = [];
    let pageCounter = 1;

    // 1. Opening Spread (pp. 01–02): Masthead, Lead Cover Story, Pull Quote & Cover Portrait
    list.push({
      id: 'cover-feature',
      shortLabel: `pp. ${pad2(pageCounter)}–${pad2(pageCounter + 1)}`,
      left: {
        id: 'cover-editorial',
        pageNo: pad2(pageCounter),
        layout: 'editorial-intro',
        sticker: 'counsel',
        tag: 'Print Special · Cover Story',
        heading: issue.title,
        subtitle: issue.subtitle,
        note: issue.coverNote,
        pullQuote: issue.pullQuote,
        quoteAuthor: displayOwner,
        inspectTarget: {
          label: 'Magazine Masthead & Title',
          insideSlotId: 'mag-meta',
        },
      },
      right: {
        id: 'cover-portrait',
        pageNo: pad2(pageCounter + 1),
        layout: 'cover-portrait',
        sticker: 'star',
        tag: 'Frontispiece · Portrait',
        heading: issue.title,
        imageUrl: issue.coverImageUrl,
        caption: issue.coverCaption,
        note: `Printed for ${displayName} · ${issue.issueNo}`,
        inspectTarget: {
          label: 'Magazine Cover Portrait & Story',
          insideSlotId: 'mag-cover',
        },
      },
    });
    pageCounter += 2;

    // 2. All Illustrated Book Spreads
    issue.bookSpreads.forEach((sp) => {
      const leftSlot = sp.id.startsWith('mag-book-custom-')
        ? sp.id
        : `mag-${sp.id}-left`;
      const rightSlot = sp.id.startsWith('mag-book-custom-')
        ? sp.id
        : `mag-${sp.id}-right`;

      list.push({
        id: sp.id,
        shortLabel: `pp. ${pad2(pageCounter)}–${pad2(pageCounter + 1)}`,
        left: {
          id: `${sp.id}-l`,
          pageNo: pad2(pageCounter),
          layout: 'photo-note',
          sticker: sp.left.sticker,
          tag: sp.left.tag,
          heading: sp.left.heading,
          imageUrl: sp.left.imageUrl,
          caption: sp.left.caption,
          note: sp.left.note,
          inspectTarget: {
            label: `Open Book Page ${pad2(pageCounter)}`,
            insideSlotId: leftSlot,
          },
        },
        right: {
          id: `${sp.id}-r`,
          pageNo: pad2(pageCounter + 1),
          layout: 'editorial-note',
          sticker: sp.right.sticker,
          tag: sp.right.tag,
          heading: sp.right.heading,
          imageUrl: sp.right.imageUrl,
          caption: sp.right.caption,
          note: sp.right.note,
          inspectTarget: {
            label: `Open Book Page ${pad2(pageCounter + 1)}`,
            insideSlotId: rightSlot,
          },
        },
      });
      pageCounter += 2;
    });

    // 3. All Contact Sheet Prints paired neatly inside the final pages of the book
    for (let i = 0; i < issue.spreads.length; i += 2) {
      const leftSp = issue.spreads[i];
      const rightSp = issue.spreads[i + 1];

      const leftSlot = leftSp.id.startsWith('mag-sp-custom-')
        ? leftSp.id
        : `mag-sp-${leftSp.id}`;
      const rightSlot = rightSp
        ? rightSp.id.startsWith('mag-sp-custom-')
          ? rightSp.id
          : `mag-sp-${rightSp.id}`
        : leftSlot;

      list.push({
        id: `archive-${i}`,
        shortLabel: `pp. ${pad2(pageCounter)}–${pad2(pageCounter + 1)}`,
        left: {
          id: `arch-l-${leftSp.id}`,
          pageNo: pad2(pageCounter),
          layout: 'photo-note',
          sticker: i % 4 === 0 ? 'sunflower' : 'rose',
          tag: `Contact Sheet · ${leftSp.tag}`,
          heading: leftSp.title,
          imageUrl: leftSp.imageUrl,
          caption: leftSp.title,
          note: leftSp.body,
          inspectTarget: {
            label: `Magazine Print · ${leftSp.title}`,
            insideSlotId: leftSlot,
          },
        },
        right: rightSp
          ? {
              id: `arch-r-${rightSp.id}`,
              pageNo: pad2(pageCounter + 1),
              layout: 'photo-note',
              sticker: 'gavel',
              tag: `Contact Sheet · ${rightSp.tag}`,
              heading: rightSp.title,
              imageUrl: rightSp.imageUrl,
              caption: rightSp.title,
              note: rightSp.body,
              inspectTarget: {
                label: `Magazine Print · ${rightSp.title}`,
                insideSlotId: rightSlot,
              },
            }
          : {
              id: `arch-colophon-${pageCounter + 1}`,
              pageNo: pad2(pageCounter + 1),
              layout: 'editorial-intro',
              sticker: 'cap',
              tag: 'Closing Colophon',
              heading: 'End of Print Issue',
              subtitle: `Bound at Table No. 27 for ${displayName}`,
              note: 'Every page inside this hardcover holds a chapter worth saving — turn back anytime.',
              pullQuote: issue.pullQuote,
              quoteAuthor: displayOwner,
            },
      });
      pageCounter += 2;
    }

    return list;
  }, [issue, displayName, displayOwner]);

  // Flatten all pages for crisp single-page mobile flipping
  const allSinglePages = useMemo<
    Array<{ page: UnifiedBookPageData; side: 'left' | 'right'; spreadIdx: number }>
  >(() => {
    const pages: Array<{
      page: UnifiedBookPageData;
      side: 'left' | 'right';
      spreadIdx: number;
    }> = [];
    allSpreads.forEach((sp, sIdx) => {
      pages.push({ page: sp.left, side: 'left', spreadIdx: sIdx });
      pages.push({ page: sp.right, side: 'right', spreadIdx: sIdx });
    });
    return pages;
  }, [allSpreads]);

  // Unified Book State: 'closed' -> 'opening' (cover physically swings open) -> 'open'
  const [bookPhase, setBookPhase] = useState<'closed' | 'opening' | 'open'>(
    'closed'
  );
  const [coverTilt, setCoverTilt] = useState({ rx: 3, ry: -8 });
  const [spreadIdx, setSpreadIdx] = useState(0);
  const [mobilePageIdx, setMobilePageIdx] = useState(0);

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

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const mobileFlipTimerRef = useRef<number | null>(null);
  const openTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
      if (mobileFlipTimerRef.current)
        window.clearTimeout(mobileFlipTimerRef.current);
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  const currentSpread = allSpreads[spreadIdx] ?? allSpreads[0];
  const currentMobileEntry =
    allSinglePages[mobilePageIdx] ?? allSinglePages[0];

  const handleOpenBook = () => {
    if (bookPhase !== 'closed') return;
    soundEngine.playUnlockChime();
    onHighlight?.(`Opened Hardcover: ${issue.title}`);
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    setSpreadIdx(0);
    setMobilePageIdx(0);

    if (reducedMotion) {
      setBookPhase('open');
      return;
    }

    setBookPhase('opening');
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(() => {
      setBookPhase('open');
    }, 760);
  };

  const handleCloseBook = () => {
    soundEngine.playPaperTap();
    setFlipState(null);
    setMobileFlipState(null);
    setBookPhase('closed');
  };

  const turnSpread = (nextIdx: number, explicitDir?: 'next' | 'prev') => {
    if (allSpreads.length <= 1) return;
    const bounded =
      ((nextIdx % allSpreads.length) + allSpreads.length) % allSpreads.length;
    if (bounded === spreadIdx || flipState) return;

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
      explicitDir ?? (bounded > spreadIdx ? 'next' : 'prev');
    setFlipState({ fromIdx: spreadIdx, toIdx: bounded, dir });
    if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    flipTimerRef.current = window.setTimeout(() => {
      setSpreadIdx(bounded);
      setFlipState(null);
    }, 670);
  };

  const turnMobilePage = (nextPageIdx: number, explicitDir?: 'next' | 'prev') => {
    if (allSinglePages.length <= 1) return;
    const bounded =
      ((nextPageIdx % allSinglePages.length) + allSinglePages.length) %
      allSinglePages.length;
    if (bounded === mobilePageIdx || mobileFlipState) return;

    soundEngine.playPaperTap();
    const targetEntry = allSinglePages[bounded];
    if (targetEntry) {
      setSpreadIdx(targetEntry.spreadIdx);
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reducedMotion) {
      setMobilePageIdx(bounded);
      return;
    }

    const dir: 'next' | 'prev' =
      explicitDir ?? (bounded > mobilePageIdx ? 'next' : 'prev');
    setMobileFlipState({ fromIdx: mobilePageIdx, toIdx: bounded, dir });
    if (mobileFlipTimerRef.current)
      window.clearTimeout(mobileFlipTimerRef.current);
    mobileFlipTimerRef.current = window.setTimeout(() => {
      setMobilePageIdx(bounded);
      setMobileFlipState(null);
    }, 510);
  };

  // Desktop 3D base sheets while a leaf is flipping
  const baseLeftSpread = flipState
    ? flipState.dir === 'next'
      ? allSpreads[flipState.fromIdx]
      : allSpreads[flipState.toIdx]
    : currentSpread;
  const baseRightSpread = flipState
    ? flipState.dir === 'next'
      ? allSpreads[flipState.toIdx]
      : allSpreads[flipState.fromIdx]
    : currentSpread;

  const leafFrontSpread = flipState
    ? flipState.dir === 'next'
      ? allSpreads[flipState.fromIdx]
      : allSpreads[flipState.toIdx]
    : null;
  const leafBackSpread = flipState
    ? flipState.dir === 'next'
      ? allSpreads[flipState.toIdx]
      : allSpreads[flipState.fromIdx]
    : null;

  return (
    <section className="py-16 sm:py-24 px-3.5 sm:px-5 bg-[#fffefa] text-[#0a0a0a] border-y-4 border-[#0a0a0a] overflow-hidden">
      <div
        ref={revealRef}
        className={`max-w-5xl mx-auto scene-stage ${
          entered ? 'is-entered' : ''
        }`}
      >
        {bookPhase !== 'open' ? (
          /* CLOSED & OPENING 3D HARDCOVER BOOK STAGE */
          <div className="flex flex-col items-center text-center gap-5 py-4 sm:py-6">
            <div className="text-center max-w-xl px-2">
              <span className="font-type text-[11px] uppercase tracking-[0.2em] text-[#dc2626] font-bold">
                {issue.issueNo} · Hardcover Edition
              </span>
              <h2 className="font-hand font-bold text-[clamp(2.5rem,9vw,4.5rem)] leading-[0.95] text-[#0a0a0a] mt-1 text-balance">
                {issue.title}
              </h2>
              <p className="font-hand font-bold text-xl sm:text-2xl text-[#525252] mt-1">
                {issue.subtitle}
              </p>
            </div>

            {/* 3D Interactive Book Cover + Under-Cover Page 01 Reveal */}
            <div
              className="relative py-4 px-2 sm:px-6"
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
                className="w-[286px] sm:w-[356px] h-[420px] sm:h-[464px] relative mx-auto"
                style={{
                  transformStyle: 'preserve-3d',
                  transform:
                    bookPhase === 'opening'
                      ? 'rotateX(2deg) rotateY(0deg)'
                      : `rotateX(${coverTilt.rx}deg) rotateY(${coverTilt.ry}deg)`,
                  transition: 'transform 0.3s ease-out',
                }}
              >
                {/* Real Page 01 Directly Beneath the Hardcover — Revealed as Cover Swings Open */}
                <div
                  className="absolute inset-y-1.5 inset-x-1 bg-[#fffefa] border-[2.5px] border-[#0a0a0a] overflow-hidden shadow-[10px_16px_26px_rgba(0,0,0,0.3)]"
                  style={{
                    transform: 'translateZ(-10px)',
                  }}
                >
                  <RenderedBookPage
                    page={allSpreads[0].left}
                    side="right"
                    issueNo={issue.issueNo}
                    issueTitle={issue.title}
                    displayName={displayName}
                    allowInspect={false}
                  />
                </div>

                {/* Right Stacked 3D Page Block Thickness (Gilded Cream Fore-Edge) */}
                <div
                  aria-hidden="true"
                  className="absolute top-2.5 bottom-2.5 -right-3.5 sm:-right-4 w-4 sm:w-5 bg-[#f5eedc] border-y-2 border-r-2 border-[#0a0a0a]"
                  style={{
                    transform: 'rotateY(78deg) translateZ(-4px)',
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
                    transform: 'rotateX(-76deg) translateZ(-4px)',
                    transformOrigin: 'top center',
                    backgroundImage:
                      'repeating-linear-gradient(180deg, #fffdf5 0 2px, #cfc5b0 2px 4px)',
                  }}
                />
                {/* Hanging Crimson Silk Bookmark Ribbon with Gold Piping */}
                <div
                  aria-hidden="true"
                  className="absolute -bottom-8 right-11 w-5 sm:w-5.5 h-11 bg-[#991b1b] border-2 border-[#0a0a0a] shadow-md flex justify-center"
                  style={{
                    clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)',
                    transform: 'translateZ(-6px)',
                  }}
                >
                  <span className="w-[2px] h-full bg-[#facc15]/80" />
                </div>

                {/* 3D Front Hardcover Button — Morocco Leather Collector's Folio */}
                <button
                  type="button"
                  onClick={handleOpenBook}
                  disabled={bookPhase === 'opening'}
                  aria-label="Open 3D hardcover Birthday Edition book"
                  className={`group absolute inset-0 w-full h-full text-white border-[3px] border-[#0a0a0a] p-5 sm:p-6 shadow-[12px_16px_0_#0a0a0a] flex flex-col justify-between text-left cursor-pointer overflow-hidden ${
                    bookPhase === 'opening' ? 'book-3d-cover-opening' : ''
                  }`}
                  style={{
                    backgroundColor: '#6d1616',
                    backgroundImage:
                      'radial-gradient(circle at 22% 18%, rgba(220, 38, 38, 0.42) 0%, rgba(127, 29, 29, 0.25) 48%, rgba(45, 7, 7, 0.72) 100%)',
                    backfaceVisibility: 'hidden',
                    transformOrigin: 'left center',
                  }}
                >
                  {/* Sculpted Bound Leather Spine with Raised Hubs & Hinge Groove */}
                  <span
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-0 w-6 sm:w-7 bg-[#3f0909] border-r-2 border-[#0a0a0a] shadow-[inset_-4px_0_8px_rgba(0,0,0,0.48)] flex flex-col justify-evenly items-stretch py-7"
                  >
                    {[0, 1, 2, 3, 4].map((ribIdx) => (
                      <span
                        key={ribIdx}
                        className="block h-2.5 w-full bg-[#581010] border-y border-[#facc15]/60 shadow-[0_2px_3px_rgba(0,0,0,0.55)]"
                      />
                    ))}
                  </span>

                  {/* Double Gold-Foil Fillet Outer Frame */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 bottom-2.5 left-8 right-2.5 border border-[#facc15]/75"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 bottom-3.5 left-9 right-3.5 border border-[#fde047]/35"
                  />

                  {/* Corner Brass Filigree Ornaments */}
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

                  {/* Top Edition Foil Stamp Row */}
                  <div className="pl-7 sm:pl-8 pt-1 flex items-center justify-between gap-2 relative z-10">
                    <span className="font-type text-[9px] sm:text-[9.5px] uppercase tracking-[0.2em] text-[#fde047] font-bold">
                      {issue.issueNo}
                    </span>
                    <span className="font-type text-[9px] font-bold uppercase tracking-[0.16em] text-[#fef08a] border border-[#facc15]/55 px-1.5 py-0.5 bg-black/25 tabular-nums">
                      {allSinglePages.length} Pages
                    </span>
                  </div>

                  {/* Center Embossed Medallion & Gold-Foiled Title Cartouche */}
                  <div className="pl-7 sm:pl-8 pr-1 my-auto relative z-10 flex flex-col items-center text-center gap-2.5">
                    <div className="relative flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-[#facc15] bg-[#4a0c0c]/85 shadow-[inset_0_0_16px_rgba(0,0,0,0.55),0_4px_12px_rgba(0,0,0,0.35)] transition-transform duration-300 group-hover:scale-105">
                      <span
                        aria-hidden="true"
                        className="absolute inset-1.5 rounded-full border border-dashed border-[#fde047]/65"
                      />
                      <div className="w-13 h-13 sm:w-15 sm:h-15">
                        <SunflowerSvg />
                      </div>
                    </div>

                    <div className="w-full space-y-1">
                      <div className="flex items-center justify-center gap-2 text-[#facc15]/80">
                        <span className="h-[1px] flex-1 bg-[#facc15]/55" />
                        <span className="font-type text-[8.5px] uppercase tracking-[0.24em] text-[#fef08a]">
                          Collector’s Folio
                        </span>
                        <span className="h-[1px] flex-1 bg-[#facc15]/55" />
                      </div>
                      <h3 className="font-hand font-bold text-3xl sm:text-[2.45rem] leading-[0.95] text-[#fef9c3] drop-shadow-[0_2px_0_rgba(0,0,0,0.6)]">
                        {issue.title}
                      </h3>
                      <p className="font-type text-[9px] sm:text-[9.5px] uppercase tracking-[0.16em] text-white/85 line-clamp-1">
                        {issue.subtitle}
                      </p>
                    </div>

                    {/* Cream Vellum Ex-Libris Bookplate */}
                    <div className="bg-[#fffefa] text-[#0a0a0a] border border-[#0a0a0a] px-3 py-1 shadow-[2px_2px_0_rgba(0,0,0,0.45)]">
                      <span className="font-type text-[8.5px] font-bold uppercase tracking-[0.18em] block">
                        Ex Libris · {displayName}
                      </span>
                    </div>
                  </div>

                  {/* Bottom CTA & Wax Seal */}
                  <div className="pl-7 sm:pl-8 pb-1 flex items-center justify-between gap-2 relative z-10">
                    <span className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-3.5 sm:px-4 py-2 group-hover:bg-[#fde047] shadow-[2px_3px_0_#0a0a0a]">
                      {bookPhase === 'opening' ? 'Opening Book…' : 'Open Book →'}
                    </span>
                    <MoltenWaxSeal
                      text="OPEN"
                      locked
                      size="sm"
                      variant="gold"
                      pouring
                    />
                  </div>
                </button>
              </div>
            </div>

            <p className="font-type text-[10.5px] uppercase tracking-[0.16em] text-[#737373]">
              Everything inside is bound page by page — tap the cover to read
            </p>
          </div>
        ) : (
          /* OPEN HARDCOVER BOOK — ALL PAGES & FEATURES LIVE INSIDE PAGE BY PAGE */
          <div className="book-spread-unfold">
            {/* Compact Top Control Bar Above the Open Hardcover */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 px-1">
              <div className="text-left">
                <span className="font-type text-[10px] uppercase tracking-[0.18em] text-[#dc2626] font-bold block">
                  {issue.issueNo} · Open Hardcover
                </span>
                <h2 className="font-hand font-bold text-2xl sm:text-3xl leading-none text-[#0a0a0a]">
                  {issue.title}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden md:inline font-type text-[10.5px] uppercase tracking-widest text-[#525252] mr-1 tabular-nums">
                  pp. {currentSpread.left.pageNo}–{currentSpread.right.pageNo} /{' '}
                  {pad2(allSinglePages.length)}
                </span>
                <span className="md:hidden font-type text-[10.5px] uppercase tracking-widest text-[#525252] mr-1 tabular-nums">
                  Page {pad2(mobilePageIdx + 1)} / {pad2(allSinglePages.length)}
                </span>
                <button
                  type="button"
                  onClick={handleCloseBook}
                  className="bg-[#0a0a0a] text-white font-type text-[10px] font-bold uppercase tracking-wider px-3 py-2 border-2 border-[#0a0a0a] cursor-pointer min-h-[40px]"
                >
                  Close Book ✕
                </button>
              </div>
            </div>

            {/* Quick Page-Jump Strip (Scrollable single-line on phones, wraps neatly on desktop) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-3 no-scrollbar">
              {allSpreads.map((sp, idx) => {
                const isActiveDesktop = idx === spreadIdx;
                return (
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
                    className={`shrink-0 whitespace-nowrap font-type text-[10.5px] uppercase tracking-wider px-2.5 py-1.5 border-2 border-[#0a0a0a] cursor-pointer min-h-[38px] transition-colors ${
                      isActiveDesktop
                        ? 'bg-[#facc15] text-[#0a0a0a] font-bold'
                        : 'bg-[#fffefa] text-[#0a0a0a] hover:bg-[#fefce8]'
                    }`}
                  >
                    {idx === 0 ? `Cover · ${sp.shortLabel}` : sp.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* UNIFIED HARDCOVER BOOK STAGE */}
            <div className="relative pb-4" style={{ perspective: '2200px' }}>
              {/* Hanging Crimson Silk Bookmark Ribbon */}
              <div
                aria-hidden="true"
                className="hidden md:block absolute -bottom-2 left-[52%] w-5 h-10 bg-[#dc2626] border-2 border-[#0a0a0a] z-30 shadow-md pointer-events-none"
                style={{
                  clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
                }}
              />

              {/* Crimson Leather Book Binding Case */}
              <div className="relative bg-[#7f1d1d] p-2 sm:p-3.5 md:px-6 md:py-5 border-[3px] border-[#0a0a0a] shadow-[6px_10px_0_rgba(0,0,0,0.35),0_18px_34px_rgba(0,0,0,0.24)]">
                {/* Stacked Page Thickness Ridges on Left & Right Edges */}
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
                <div
                  className="hidden md:grid md:grid-cols-2 bg-[#fffefa] border-2 border-[#0a0a0a] relative min-h-[550px]"
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  {/* Central Binding Spine Gutter Shadow */}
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
                    <RenderedBookPage
                      page={baseLeftSpread.left}
                      side="left"
                      issueNo={issue.issueNo}
                      issueTitle={issue.title}
                      displayName={displayName}
                    />
                    {!flipState && allSpreads.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          turnSpread(
                            (spreadIdx - 1 + allSpreads.length) %
                              allSpreads.length,
                            'prev'
                          )
                        }
                        aria-label="Turn to previous spread"
                        title="Click corner to flip page back"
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
                    <RenderedBookPage
                      page={baseRightSpread.right}
                      side="right"
                      issueNo={issue.issueNo}
                      issueTitle={issue.title}
                      displayName={displayName}
                    />
                    {!flipState && allSpreads.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          turnSpread((spreadIdx + 1) % allSpreads.length, 'next')
                        }
                        aria-label="Turn to next spread"
                        title="Click corner to turn page"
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

                  {/* Sweeping Cast Shadow During Page Turn */}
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
                        <RenderedBookPage
                          page={leafFrontSpread.right}
                          side="right"
                          issueNo={issue.issueNo}
                          issueTitle={issue.title}
                          displayName={displayName}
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
                        <RenderedBookPage
                          page={leafBackSpread.left}
                          side="left"
                          issueNo={issue.issueNo}
                          issueTitle={issue.title}
                          displayName={displayName}
                          allowInspect={false}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* PHONE VIEW: SINGLE-PAGE BOUND BOOK WITH SWIPE & 3D LEAF TURN (< md) */}
                <div
                  className="md:hidden relative bg-[#fffefa] border-2 border-[#0a0a0a] min-h-[450px] overflow-hidden"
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
                          (mobilePageIdx + 1) % allSinglePages.length,
                          'next'
                        );
                      } else {
                        turnMobilePage(
                          (mobilePageIdx - 1 + allSinglePages.length) %
                            allSinglePages.length,
                          'prev'
                        );
                      }
                    }
                  }}
                >
                  {/* Subtle left spine binding crease for phone single-page book feel */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-0 w-3.5 pointer-events-none z-20"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.06) 60%, rgba(0,0,0,0) 100%)',
                    }}
                  />

                  {/* Base target page underneath during flip */}
                  <div className="relative pl-1 min-h-[450px]">
                    <RenderedBookPage
                      page={
                        (mobileFlipState
                          ? mobileFlipState.dir === 'next'
                            ? allSinglePages[mobileFlipState.toIdx]?.page
                            : allSinglePages[mobileFlipState.fromIdx]?.page
                          : currentMobileEntry.page) || currentMobileEntry.page
                      }
                      side="right"
                      issueNo={issue.issueNo}
                      issueTitle={issue.title}
                      displayName={displayName}
                    />
                  </div>

                  {/* Mobile 3D Flipping Top Page */}
                  {mobileFlipState && (
                    <div
                      className={`absolute inset-0 z-30 pointer-events-none pl-1 bg-[#fffefa] shadow-[10px_0_24px_rgba(0,0,0,0.26)] ${
                        mobileFlipState.dir === 'next'
                          ? 'book-mobile-leaf-next'
                          : 'book-mobile-leaf-prev'
                      }`}
                    >
                      <RenderedBookPage
                        page={
                          (mobileFlipState.dir === 'next'
                            ? allSinglePages[mobileFlipState.fromIdx]?.page
                            : allSinglePages[mobileFlipState.toIdx]?.page) ||
                          currentMobileEntry.page
                        }
                        side="right"
                        issueNo={issue.issueNo}
                        issueTitle={issue.title}
                        displayName={displayName}
                        allowInspect={false}
                      />
                    </div>
                  )}

                  {/* Phone curled page corner to tap forward */}
                  {!mobileFlipState && allSinglePages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        turnMobilePage(
                          (mobilePageIdx + 1) % allSinglePages.length,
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
              </div>
            </div>

            {/* Bottom Navigation Controls — Responsive Desktop Spread vs Phone Single Page */}
            <div className="hidden md:flex items-center justify-between gap-4 mt-3">
              <button
                type="button"
                disabled={!!flipState}
                onClick={() =>
                  turnSpread(
                    (spreadIdx - 1 + allSpreads.length) % allSpreads.length,
                    'prev'
                  )
                }
                className="paper-card bg-[#fffefa] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] disabled:opacity-50"
              >
                ← Previous pages
              </button>
              <span className="font-type text-xs uppercase tracking-widest text-[#525252] tabular-nums">
                {flipState
                  ? 'Turning pages…'
                  : `Pages ${currentSpread.left.pageNo}–${currentSpread.right.pageNo} of ${pad2(allSinglePages.length)}`}
              </span>
              <button
                type="button"
                disabled={!!flipState}
                onClick={() =>
                  turnSpread((spreadIdx + 1) % allSpreads.length, 'next')
                }
                className="paper-card bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer min-h-[44px] shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
              >
                Turn page →
              </button>
            </div>

            {/* Phone Thumb-Zone Controls (< md) */}
            <div className="md:hidden flex flex-col gap-2 mt-2">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!!mobileFlipState}
                  onClick={() =>
                    turnMobilePage(
                      (mobilePageIdx - 1 + allSinglePages.length) %
                        allSinglePages.length,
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
                      (mobilePageIdx + 1) % allSinglePages.length,
                      'next'
                    )
                  }
                  className="bg-[#facc15] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type font-bold text-xs uppercase tracking-wider px-3 py-3 cursor-pointer min-h-[46px] shadow-[2px_3px_0_#0a0a0a] disabled:opacity-50"
                >
                  Next Page →
                </button>
              </div>
              <p className="font-type text-[10px] uppercase tracking-widest text-[#737373] text-center tabular-nums">
                Page {pad2(mobilePageIdx + 1)} of {pad2(allSinglePages.length)} · Swipe or tap buttons to turn
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
