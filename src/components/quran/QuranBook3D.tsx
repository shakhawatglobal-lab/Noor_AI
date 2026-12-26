import React from 'react';

export interface QuranBookMaterial {
  /** Exact aspect ratio (width / height) of the original unmodified cover asset */
  aspectRatio: number;
  /** Hardcover board base color matched to the original cover edge */
  boardColor: string;
  /** Inner bevel / hardcover edge accent */
  boardEdgeColor: string;
  /** Spine leather/cloth color matched to the original cover */
  spineColor: string;
  /** Subtle foil/ribbon accent matched to the original cover */
  accentColor: string;
  /** Layered paper edge palette */
  pageStyle: 'gold-cream' | 'cream' | 'ivory-sage';
  /** Relative book thickness in pixels (desktop baseline) */
  thicknessPx: number;
}

interface QuranBook3DProps {
  coverSrc: string;
  alt: string;
  material: QuranBookMaterial;
  className?: string;
}

const PAGE_EDGE_GRADIENTS: Record<QuranBookMaterial['pageStyle'], string> = {
  'gold-cream':
    'repeating-linear-gradient(90deg, #f3e6c8 0px, #f8f0dc 1px, #dfcb9f 2px, #efe1be 3px, #d7be89 4px, #f5ead1 5px)',
  cream:
    'repeating-linear-gradient(90deg, #f5efe0 0px, #fbf7ee 1px, #e3dac4 2px, #f1ead9 3px, #dad0b6 4px, #f8f3e7 5px)',
  'ivory-sage':
    'repeating-linear-gradient(90deg, #f2eee2 0px, #f9f6ee 1px, #ddd6c5 2px, #ede8da 3px, #d3cbb7 4px, #f6f2e8 5px)',
};

const TOP_PAGE_GRADIENTS: Record<QuranBookMaterial['pageStyle'], string> = {
  'gold-cream':
    'repeating-linear-gradient(0deg, #f2e4c3 0px, #f9f1de 1px, #d9c392 2px, #eee0bc 3px, #d2b881 4px, #f5e9ce 5px)',
  cream:
    'repeating-linear-gradient(0deg, #f3ede0 0px, #faf6ec 1px, #dfd6bf 2px, #f0e8d6 3px, #d6ccb3 4px, #f7f2e5 5px)',
  'ivory-sage':
    'repeating-linear-gradient(0deg, #f0ece0 0px, #f8f5ed 1px, #dad3c2 2px, #ece7d8 3px, #d0c8b4 4px, #f5f1e6 5px)',
};

/**
 * Pure CSS 3D hardware-accelerated hardcover Arabic (RTL) Quran book.
 * Renders the EXACT unmodified original cover artwork on the front face
 * with authentic book thickness, overhanging hardcover boards, layered
 * paper edges, right-side bound spine wrap, and grounded natural shadows.
 */
export function QuranBook3D({
  coverSrc,
  alt,
  material,
  className = '',
}: QuranBook3DProps) {
  const boardT = 3; // hardcover board thickness (px)
  const overhang = 3.5; // hardcover board lip protruding past paper block (px)
  const depth = material.thicknessPx;
  const pageDepth = depth - boardT * 2;

  return (
    <div
      className={`relative flex items-end justify-center pt-3 pb-4 [--book-h:174px] sm:[--book-h:222px] ${className}`}
      style={{
        perspective: '1150px',
        perspectiveOrigin: '50% 44%',
      }}
    >
      {/* Ambient cast shadow resting on the display surface beneath the book */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[6px] left-1/2 h-6 w-[88%] -translate-x-[56%] -skew-x-[24deg] rounded-[50%] bg-slate-950/24 dark:bg-black/62 blur-[9px] transition-all duration-300 ease-out group-hover:w-[82%] group-hover:translate-x-[-58%] group-hover:opacity-65 group-hover:blur-[12px]"
      />
      {/* Tight ambient occlusion contact shadow directly under the book base */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12px] left-1/2 h-[10px] w-[74%] -translate-x-[54%] rounded-[50%] bg-slate-950/38 dark:bg-black/80 blur-[3px] transition-all duration-300 ease-out group-hover:opacity-45 group-hover:blur-[5px]"
      />

      {/* 3D Book Volume */}
      <div
        className="relative transition-transform duration-300 ease-out will-change-transform [transform-style:preserve-3d] [transform:rotateY(22deg)_rotateX(5deg)_rotateZ(-0.5deg)] group-hover:[transform:rotateY(13deg)_rotateX(2deg)_translateY(-6px)_scale(1.03)] group-active:[transform:rotateY(18deg)_rotateX(4deg)_translateY(-1px)_scale(0.99)]"
        style={{
          height: 'var(--book-h)',
          width: `calc(var(--book-h) * ${material.aspectRatio})`,
        }}
      >
        {/* Subtle silk bookmark ribbon tail peeking under the cream page block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-8px] left-[28%] h-[13px] w-[6px] transition-transform duration-300 ease-out group-hover:translate-y-[1px]"
          style={{
            transform: `translateZ(${boardT}px) rotateX(-8deg)`,
            background: `linear-gradient(90deg, rgba(0,0,0,0.22), ${material.accentColor} 45%, rgba(255,255,255,0.22) 80%, rgba(0,0,0,0.18))`,
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)',
            boxShadow: '0 2px 3px rgba(0,0,0,0.28)',
          }}
        />

        {/* 1. Back Hardcover Board */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-l-[3px] rounded-r-[2px]"
          style={{
            transform: `translateZ(${-depth / 2}px)`,
            backgroundColor: material.spineColor,
            backgroundImage:
              'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.28) 100%)',
            boxShadow: `inset 0 0 0 1px ${material.boardEdgeColor}`,
          }}
        />

        {/* Back board left outer edge thickness */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-full origin-left rounded-[1px]"
          style={{
            width: `${boardT}px`,
            transform: `translateZ(${-depth / 2}px) rotateY(-90deg)`,
            background: `linear-gradient(180deg, ${material.boardEdgeColor} 0%, ${material.spineColor} 100%)`,
          }}
        />

        {/* Back board top outer edge thickness */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 w-full origin-top"
          style={{
            height: `${boardT}px`,
            transform: `translateZ(${-depth / 2}px) rotateX(90deg)`,
            background: material.boardEdgeColor,
          }}
        />

        {/* 2. Left Layered Paper Page Block (recessed inside hardcover boards — authentic RTL side) */}
        <div
          aria-hidden="true"
          className="absolute origin-left"
          style={{
            top: `${overhang}px`,
            bottom: `${overhang}px`,
            left: `${overhang}px`,
            width: `${pageDepth}px`,
            transform: `translateZ(${-depth / 2 + boardT}px) rotateY(-90deg)`,
            backgroundImage: `linear-gradient(90deg, rgba(45,30,10,0.34) 0%, rgba(255,255,255,0.10) 14%, rgba(255,255,255,0.02) 72%, rgba(45,30,10,0.32) 100%), linear-gradient(180deg, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0.02) 45%, rgba(40,28,10,0.22) 100%), ${PAGE_EDGE_GRADIENTS[material.pageStyle]}`,
            boxShadow:
              'inset 0 2px 3px rgba(35,22,8,0.28), inset 0 -2px 4px rgba(35,22,8,0.34)',
          }}
        />

        {/* 3. Top Layered Paper Page Edge (recessed beneath overhanging top board lip) */}
        <div
          aria-hidden="true"
          className="absolute origin-top"
          style={{
            top: `${overhang}px`,
            left: `${overhang}px`,
            right: '1px',
            height: `${pageDepth}px`,
            transform: `translateZ(${-depth / 2 + boardT}px) rotateX(90deg)`,
            backgroundImage: `linear-gradient(180deg, rgba(35,22,8,0.28) 0%, rgba(255,255,255,0.18) 25%, rgba(255,255,255,0.08) 70%, rgba(35,22,8,0.30) 100%), ${TOP_PAGE_GRADIENTS[material.pageStyle]}`,
            boxShadow: 'inset 2px 0 3px rgba(35,22,8,0.18)',
          }}
        />

        {/* 4. Right Bound Leather/Cloth Spine Face (solid enclosure + gold rib accents) */}
        <div
          aria-hidden="true"
          className="absolute left-full top-0 h-full origin-left rounded-[1px]"
          style={{
            width: `${depth}px`,
            transform: `translateZ(${-depth / 2}px) rotateY(-90deg)`,
            background: `linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(255,255,255,0.09) 24%, rgba(0,0,0,0.08) 74%, rgba(0,0,0,0.32) 100%), ${material.spineColor}`,
            boxShadow: `inset 0 12px 0 -10px ${material.accentColor}, inset 0 -12px 0 -10px ${material.accentColor}`,
          }}
        />

        {/* 5. Bottom Board + Inner Edge Enclosure */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-full w-full origin-top"
          style={{
            height: `${depth}px`,
            transform: `translateZ(${depth / 2}px) rotateX(-90deg)`,
            background: `linear-gradient(180deg, rgba(0,0,0,0.32), rgba(0,0,0,0.52)), ${material.spineColor}`,
          }}
        />

        {/* 6. Front Hardcover Board Left Outer Edge Thickness */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-full origin-left rounded-[1px]"
          style={{
            width: `${boardT}px`,
            transform: `translateZ(${depth / 2 - boardT}px) rotateY(-90deg)`,
            background: `linear-gradient(180deg, rgba(255,255,255,0.24) 0%, ${material.boardEdgeColor} 20%, ${material.spineColor} 100%)`,
          }}
        />

        {/* 7. Front Hardcover Board Top Outer Edge Thickness */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 w-full origin-top"
          style={{
            height: `${boardT}px`,
            transform: `translateZ(${depth / 2 - boardT}px) rotateX(90deg)`,
            background: `linear-gradient(90deg, rgba(255,255,255,0.30) 0%, ${material.boardEdgeColor} 40%, ${material.spineColor} 100%)`,
          }}
        />

        {/* 8. Front Cover Face — EXACT UNMODIFIED ORIGINAL COVER ARTWORK */}
        <div
          className="relative h-full w-full overflow-hidden rounded-l-[3px] rounded-r-[2px]"
          style={{
            transform: `translateZ(${depth / 2}px)`,
            backgroundColor: material.boardColor,
            boxShadow:
              '0 1px 2px rgba(0,0,0,0.26), inset 0 0 0 1px rgba(255,255,255,0.12)',
          }}
        >
          <img
            src={coverSrc}
            alt={alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            className="h-full w-full object-fill select-none"
          />

          {/* Subtle right-edge cloth spine binding groove (French joint crease) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-[13px]"
            style={{
              background:
                'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.06) 24%, rgba(0,0,0,0.24) 38%, rgba(255,255,255,0.20) 48%, rgba(0,0,0,0.06) 68%, rgba(0,0,0,0.28) 100%)',
            }}
          />

          {/* Delicate top-right & bottom-right spine hinge band lines */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[12%] right-0 h-[1.5px] w-[10px] opacity-55"
            style={{ backgroundColor: material.accentColor }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[12%] right-0 h-[1.5px] w-[10px] opacity-55"
            style={{ backgroundColor: material.accentColor }}
          />

          {/* Subtle directional studio lighting sheen (preserves exact artwork colors & script) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(122deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 26%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.12) 100%)',
            }}
          />

          {/* Crisp left-edge paper-board catchlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[1.5px] bg-white/30"
          />
        </div>
      </div>
    </div>
  );
}
