import React from 'react';
import { ArrowRight } from 'lucide-react';
import { playStudioSfx, unlockStudioAudio } from './stage/studioAudio';
import type { StudioWorkbenchId } from './types';

interface StudioHubProps {
  onEnterWorkbench: (id: StudioWorkbenchId) => void;
}

/** Bespoke pure Ligne Claire soft-capsule miniature artwork for the Puppet Studio card */
const SoftCapsulePuppetArtwork: React.FC = () => (
  <svg viewBox="0 0 360 220" className="w-full h-full" aria-hidden="true">
    <defs>
      <radialGradient id="hubGlowSoftPuppet" cx="50%" cy="56%" r="50%">
        <stop offset="0%" stopColor="#D4603A" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#0E1718" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="360" height="220" fill="url(#hubGlowSoftPuppet)" />
    {/* Isometric ground grid hint */}
    <polygon points="180,124 276,168 180,212 84,168" fill="none" stroke="#224143" strokeWidth="1.2" />
    {/* Ground-Plane Master Root Ring + Integrated Facing Arrow */}
    <ellipse cx="180" cy="170" rx="54" ry="18" fill="#52B3A6" fillOpacity="0.08" stroke="#52B3A6" strokeWidth="2.1" />
    <line x1="226" y1="180" x2="245" y2="191" stroke="#52B3A6" strokeWidth="2.8" strokeLinecap="round" />
    <polygon points="256,197 238,194 245,183" fill="#52B3A6" />

    {/* Contact Shadow */}
    <ellipse cx="180" cy="170" rx="34" ry="10" fill="#070E0F" opacity="0.6" />

    {/* Pear-shaped Ligne Claire Soft-Capsule Character */}
    <g transform="translate(180, 168)">
      {/* Far Arm */}
      <path d="M 19 -62 C 30 -50, 34 -37, 29 -28 C 23 -25, 16 -33, 14 -48 Z" fill="#E6D4B8" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Far Leg */}
      <path d="M 4 -24 L 4 -4 Q 4 1 11 1 L 19 1 Q 24 1 23 -6 L 21 -24 Z" fill="#E6D4B8" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Pear Torso */}
      <path d="M -18 -72 C -29 -56, -34 -32, -26 -16 Q -14 -8 0 -10 Q 14 -8 26 -16 C 34 -32, 29 -56, 18 -72 Z" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2.6" strokeLinejoin="round" />
      {/* Hard-edged Cel Shadow Crescent on Torso */}
      <path d="M 10 -68 C 22 -52, 26 -30, 19 -15 Q 10 -10 2 -12 C 13 -24, 16 -46, 10 -68 Z" fill="#E6D4B8" />
      {/* Near Contiguous Stubby Leg */}
      <path d="M -21 -24 L -22 -5 Q -22 2 -14 2 L -6 2 Q -1 2 -2 -5 L -2 -24 Z" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="-11.5" cy="-23" rx="10" ry="6" fill="#FAF0DE" />
      {/* Barista Apron */}
      <path d="M -14 -56 L 14 -56 C 23 -42, 23 -22, 18 -14 Q 0 -10 -18 -14 C -23 -22, -23 -42, -14 -56 Z" fill="#714D37" stroke="#2B1B17" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="-9" y="-34" width="18" height="11" rx="3" fill="#563927" stroke="#2B1B17" strokeWidth="1.7" />
      {/* Nested Soft Round Head */}
      <ellipse cx="0" cy="-104" rx="34" ry="31" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2.7" />
      <path d="M 11 -132 A 31 29 0 0 1 11 -75 A 25 27 0 0 0 11 -132 Z" fill="#E6D4B8" />
      {/* Knit Beanie */}
      <circle cx="0" cy="-140" r="8" fill="#D4603A" stroke="#2B1B17" strokeWidth="2.3" />
      <path d="M -33 -115 C -33 -143, 33 -143, 33 -115 Z" fill="#D4603A" stroke="#2B1B17" strokeWidth="2.4" />
      <path d="M -35 -118 Q 0 -124 35 -118 Q 37 -111 33 -108 Q 0 -114 -33 -108 Q -37 -111 -35 -118 Z" fill="#B34B2A" stroke="#2B1B17" strokeWidth="2.3" />
      {/* Front SE Face */}
      <ellipse cx="-5" cy="-93" rx="4.6" ry="2.8" fill="#F2A798" opacity="0.85" />
      <ellipse cx="22" cy="-93" rx="4.2" ry="2.6" fill="#F2A798" opacity="0.85" />
      <ellipse cx="1" cy="-100" rx="2.7" ry="3.5" fill="#2B1B17" />
      <ellipse cx="18" cy="-100" rx="2.4" ry="3.3" fill="#2B1B17" />
      <path d="M 6 -94 Q 10 -90 14 -94" fill="none" stroke="#2B1B17" strokeWidth="2" strokeLinecap="round" />
      {/* Near Articulated Arm + Coffee Mug */}
      <path d="M -18 -62 C -28 -48, -26 -34, -14 -28 C -9 -26, -6 -32, -10 -44 Z" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="-11" y="-39" width="13" height="14" rx="2.8" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2.1" />
      <ellipse cx="-4.5" cy="-38.5" rx="6" ry="2.2" fill="#5C3622" stroke="#2B1B17" strokeWidth="1.6" />
    </g>
  </svg>
);

/** Bespoke isometric Cutaway Brew Hall illustration for the Buildings & Rooms card */
const BuildingCardArtwork: React.FC = () => (
  <svg
    viewBox="0 0 360 220"
    className="w-full h-full"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="hubGlowRoom" cx="50%" cy="54%" r="48%">
        <stop offset="0%" stopColor="#E6A15C" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#0E1718" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="360" height="220" fill="url(#hubGlowRoom)" />
    {/* Compass Ring */}
    <ellipse cx="180" cy="156" rx="134" ry="44" fill="none" stroke="#3E615E" strokeWidth="1" strokeDasharray="3 4" opacity="0.7" />
    <ellipse cx="180" cy="156" rx="112" ry="36" fill="none" stroke="#52B3A6" strokeWidth="0.9" opacity="0.35" />

    {/* Isometric Cutaway Room */}
    <g transform="translate(180, 128)">
      {/* Stone Plinth Base */}
      <polygon points="0,68 -98,20 -98,32 0,80" fill="#6F7673" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="0,68 98,20 98,32 0,80" fill="#525957" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />

      {/* Honey Oak Floor Slab */}
      <polygon points="0,68 -98,20 0,-28 98,20" fill="#C4874C" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Floor Plank Lines */}
      <line x1="-73" y1="8" x2="25" y2="56" stroke="#8C592B" strokeWidth="1.2" opacity="0.7" />
      <line x1="-49" y1="-4" x2="49" y2="44" stroke="#8C592B" strokeWidth="1.2" opacity="0.7" />
      <line x1="-25" y1="-16" x2="73" y2="32" stroke="#8C592B" strokeWidth="1.2" opacity="0.7" />

      {/* Left Back Wall (Butter Cream Plaster) */}
      <polygon points="-98,20 0,-28 0,-108 -98,-60" fill="#F3E2C2" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Right Back Wall (Shaded Cream Plaster) */}
      <polygon points="0,-28 98,20 98,-60 0,-108" fill="#E7D1AC" stroke="#2B1B17" strokeWidth="2.5" strokeLinejoin="round" />

      {/* 0.5T Sub-Grid Overlay Lines on Right Wall */}
      <g stroke="#52B3A6" strokeWidth="0.9" opacity="0.45">
        <line x1="24" y1="-96" x2="24" y2="-16" />
        <line x1="49" y1="-84" x2="49" y2="-4" />
        <line x1="74" y1="-72" x2="74" y2="8" />
        <line x1="0" y1="-88" x2="98" y2="-40" />
        <line x1="0" y1="-68" x2="98" y2="-20" />
        <line x1="0" y1="-48" x2="98" y2="0" />
      </g>

      {/* Top Plaster Wall Cap */}
      <polygon points="0,-108 -98,-60 -90,-64 0,-116 90,-64 98,-60" fill="#FAF0DC" stroke="#2B1B17" strokeWidth="2.2" strokeLinejoin="round" />

      {/* Structural Timber Posts & Header Beams */}
      <polygon points="-98,20 -90,16 -90,-64 -98,-60" fill="#7D4C2A" stroke="#2B1B17" strokeWidth="2" />
      <polygon points="-5,-30 5,-30 5,-110 -5,-110" fill="#6E4223" stroke="#2B1B17" strokeWidth="2" />
      <polygon points="90,16 98,20 98,-60 90,-64" fill="#663D20" stroke="#2B1B17" strokeWidth="2" />
      <polygon points="-98,20 0,-28 0,-20 -98,28" fill="#8A5631" stroke="#2B1B17" strokeWidth="1.8" />
      <polygon points="0,-28 98,20 98,28 0,-20" fill="#784928" stroke="#2B1B17" strokeWidth="1.8" />

      {/* Arched Window on Left Wall */}
      <path d="M-68,-12 L-68,-44 C-68,-60 -36,-76 -36,-60 L-36,-28 Z" fill="#8CC4BD" stroke="#6E4223" strokeWidth="4" strokeLinejoin="round" />
      <path d="M-68,-12 L-68,-44 C-68,-60 -36,-76 -36,-60 L-36,-28 Z" fill="none" stroke="#2B1B17" strokeWidth="1.8" />
      <line x1="-52" y1="-65" x2="-52" y2="-20" stroke="#6E4223" strokeWidth="2" />
      <line x1="-68" y1="-34" x2="-36" y2="-50" stroke="#6E4223" strokeWidth="2" />

      {/* Warm Glowing Brass Sconces */}
      <g transform="translate(-18, -56)">
        <circle cx="0" cy="0" r="11" fill="#F8C468" opacity="0.3" />
        <ellipse cx="0" cy="-1" rx="4.5" ry="6" fill="#FFE6A8" stroke="#2B1B17" strokeWidth="1.6" />
        <rect x="-3" y="5" width="6" height="4" rx="1" fill="#C48F3F" stroke="#2B1B17" strokeWidth="1.4" />
      </g>
      <g transform="translate(52, -32)">
        <circle cx="0" cy="0" r="11" fill="#F8C468" opacity="0.3" />
        <ellipse cx="0" cy="-1" rx="4.5" ry="6" fill="#FFE6A8" stroke="#2B1B17" strokeWidth="1.6" />
        <rect x="-3" y="5" width="6" height="4" rx="1" fill="#C48F3F" stroke="#2B1B17" strokeWidth="1.4" />
      </g>
    </g>
  </svg>
);

/** Bespoke isometric Props & Pedestal illustration for the Props & Assets card */
const PropCardArtwork: React.FC = () => (
  <svg
    viewBox="0 0 360 220"
    className="w-full h-full"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="hubGlowProps" cx="50%" cy="56%" r="48%">
        <stop offset="0%" stopColor="#52B3A6" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#0E1718" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="360" height="220" fill="url(#hubGlowProps)" />
    {/* Compass Ring */}
    <ellipse cx="180" cy="166" rx="128" ry="36" fill="none" stroke="#3E615E" strokeWidth="1" strokeDasharray="3 4" opacity="0.7" />

    {/* Overhead Timber Beam + Hanging Fern */}
    <g transform="translate(78, 22)">
      <polygon points="104,24 12,56 12,68 104,36" fill="#9A6439" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="104,24 114,28 114,132 104,128" fill="#7D4E2A" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Hanging Rope */}
      <line x1="40" y1="58" x2="40" y2="82" stroke="#D8C29D" strokeWidth="2" />
      {/* Fern Fronds */}
      <g transform="translate(40, 84)">
        <path d="M0,0 C-18,-8 -32,-2 -34,12 C-20,10 -10,8 0,4 Z" fill="#5D8A57" stroke="#2B1B17" strokeWidth="1.8" />
        <path d="M0,0 C18,-8 30,-2 32,12 C18,10 10,8 0,4 Z" fill="#6FA063" stroke="#2B1B17" strokeWidth="1.8" />
        <path d="M0,2 C-12,6 -22,18 -18,28 C-8,22 -2,14 0,6 Z" fill="#4E7849" stroke="#2B1B17" strokeWidth="1.8" />
        <path d="M0,2 C12,6 22,18 18,28 C8,22 2,14 0,6 Z" fill="#5D8A57" stroke="#2B1B17" strokeWidth="1.8" />
        {/* Terracotta Hanging Pot */}
        <polygon points="-13,6 13,6 9,22 -9,22" fill="#C46641" stroke="#2B1B17" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </g>

    {/* Wall Swatch Panel + Oak Shelf */}
    <g transform="translate(194, 42)">
      <polygon points="0,10 68,42 68,120 0,88" fill="#EFE0C4" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="16,56 54,74 54,82 16,64" fill="#9A6338" stroke="#2B1B17" strokeWidth="2" strokeLinejoin="round" />
      <rect x="24" y="45" width="9" height="12" rx="2" fill="#E8EFEA" stroke="#2B1B17" strokeWidth="1.8" />
      <rect x="37" y="51" width="9" height="12" rx="2" fill="#C46641" stroke="#2B1B17" strokeWidth="1.8" />
    </g>

    {/* Circular Timber & Stone Plinth */}
    <g transform="translate(180, 158)">
      <ellipse cx="0" cy="14" rx="76" ry="26" fill="#666E6B" stroke="#2B1B17" strokeWidth="2.5" />
      <rect x="-76" y="0" width="152" height="14" fill="#666E6B" />
      <line x1="-76" y1="0" x2="-76" y2="14" stroke="#2B1B17" strokeWidth="2.5" />
      <line x1="76" y1="0" x2="76" y2="14" stroke="#2B1B17" strokeWidth="2.5" />
      <ellipse cx="0" cy="0" rx="76" ry="26" fill="#B87D49" stroke="#2B1B17" strokeWidth="2.5" />
      <ellipse cx="0" cy="0" rx="64" ry="21" fill="#C58B55" stroke="#8C592B" strokeWidth="1.5" />
    </g>

    {/* Burnished Brass Espresso Machine */}
    <g transform="translate(148, 96)">
      {/* Base Tray */}
      <polygon points="32,68 -2,52 28,36 62,52" fill="#8C5D2E" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Brass Body */}
      <polygon points="-2,52 -2,16 28,2 28,36" fill="#D8A756" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="28,2 58,16 58,50 28,36" fill="#BE8A3B" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      <polygon points="-2,16 28,2 58,16 28,30" fill="#EAC173" stroke="#2B1B17" strokeWidth="2.4" strokeLinejoin="round" />
      {/* Pressure Gauge */}
      <circle cx="14" cy="24" r="6" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="2" />
      <line x1="14" y1="24" x2="17" y2="21" stroke="#C44D2D" strokeWidth="1.6" strokeLinecap="round" />
      {/* Ceramic Cup */}
      <rect x="26" y="42" width="11" height="10" rx="2" fill="#FAF0DE" stroke="#2B1B17" strokeWidth="1.8" />
    </g>

    {/* Burlap Coffee Sack */}
    <g transform="translate(210, 134)">
      <path d="M6,28 C2,18 4,8 14,6 C24,8 26,18 22,28 Z" fill="#C49F6E" stroke="#2B1B17" strokeWidth="2.2" />
      <ellipse cx="14" cy="7" rx="7" ry="3" fill="#5D3A22" stroke="#2B1B17" strokeWidth="1.8" />
    </g>
  </svg>
);

const HUB_CARDS: readonly {
  id: StudioWorkbenchId;
  title: string;
  description: string;
  cta: string;
  artwork: React.ComponentType;
}[] = [
  {
    id: 'PUPPET',
    title: 'Puppet Studio',
    description: 'Capsule character rig, 4-angle PixiJS 2D/3D stage, modular wardrobe, expressions, and stop-motion timeline.',
    cta: 'Enter Puppet Studio',
    artwork: SoftCapsulePuppetArtwork,
  },
  {
    id: 'ROOMS',
    title: 'Buildings & Rooms',
    description: 'Room archetypes, cutaway architecture, 0.5T wall sub-grid overlays, and procedural material packs.',
    cta: 'Enter Building Workbench',
    artwork: BuildingCardArtwork,
  },
  {
    id: 'PROPS',
    title: 'Props & Assets',
    description: 'SmartProps, DecorProps, adaptive mount pedestals, animated foliage cards, and Pack 05A swatches.',
    cta: 'Enter Prop Workbench',
    artwork: PropCardArtwork,
  },
];

/**
 * Welcoming Title / Hub landing screen routing into the Studio workbenches.
 */
export const StudioHub: React.FC<StudioHubProps> = ({ onEnterWorkbench }) => {
  const handleEnter = (id: StudioWorkbenchId) => {
    unlockStudioAudio();
    playStudioSfx('snap_capture', 0.85);
    onEnterWorkbench(id);
  };

  return (
    <div
      className="min-h-screen w-full bg-[#0A1313] text-[#F7F1E5] flex flex-col justify-between relative overflow-x-hidden"
      data-testid="studio-hub"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 18%, rgba(212, 96, 58, 0.12), transparent 52%), linear-gradient(rgba(82, 179, 166, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(82, 179, 166, 0.055) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 36px 36px, 36px 36px',
      }}
    >
      {/* Subtle top framing rule */}
      <div className="h-1 w-full bg-gradient-to-r from-transparent via-[#D4603A]/55 to-transparent" />

      <main className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-10 sm:py-14 max-w-[1320px] w-full mx-auto">
        {/* Title Lockup */}
        <div className="text-center max-w-2xl mb-10 sm:mb-12">
          <h1 className="text-3xl sm:text-[42px] font-extrabold tracking-[0.06em] uppercase text-[#F7F1E5] leading-tight">
            Hearth &amp; Roast
          </h1>
          <p className="mt-2 text-xs sm:text-sm font-semibold tracking-[0.26em] uppercase text-[#D9A77C]">
            Diorama Asset Studio
          </p>
          <p className="mt-3 text-sm text-[#95AFAD] leading-relaxed">
            Draft 2D/2.5D Ligne Claire characters, inspect cutaway room architecture, and tune 3D café props in one cohesive drafting workbench.
          </p>
        </div>

        {/* Three Primary Subsystem Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
          {HUB_CARDS.map((card) => {
            const Artwork = card.artwork;
            return (
              <section
                key={card.id}
                data-testid={`hub-card-${card.id.toLowerCase()}`}
                className="group relative flex flex-col rounded-2xl bg-[#101A1B]/95 border border-[#C66A43]/35 hover:border-[#D4603A]/80 shadow-[0_18px_42px_rgba(0,0,0,0.45)] transition-all duration-200 hover:-translate-y-1 overflow-hidden"
              >
                {/* Warm interior corner hairlines */}
                <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/[0.04]" />

                <div className="px-6 pt-6 pb-2 text-center">
                  <h2 className="text-lg sm:text-[20px] font-bold tracking-[0.05em] uppercase text-[#F7F1E5]">
                    {card.title}
                  </h2>
                </div>

                {/* Isometric Illustration Frame */}
                <div className="mx-5 my-2 rounded-xl bg-[#0B1415] border border-[#1E3130] aspect-[16/10] overflow-hidden flex items-center justify-center">
                  <Artwork />
                </div>

                <div className="px-6 pt-3 pb-6 flex-1 flex flex-col justify-between text-center gap-5">
                  <p className="text-[13px] leading-relaxed text-[#9DB7B5]">
                    {card.description}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleEnter(card.id)}
                    data-testid={`enter-${card.id.toLowerCase()}`}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#D4603A] hover:bg-[#E16F49] active:bg-[#BC502E] text-[#FFF9F2] text-[13px] font-semibold tracking-wide inline-flex items-center justify-center gap-2 transition-colors shadow-[0_6px_18px_rgba(212,96,58,0.28)] cursor-pointer"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      </main>

      <footer className="px-6 py-4 text-center text-[11px] text-[#5D7776] tracking-wide">
        Hearth &amp; Roast Unified Diorama Studio · PixiJS v8 + @pixi/3d
      </footer>
    </div>
  );
};
