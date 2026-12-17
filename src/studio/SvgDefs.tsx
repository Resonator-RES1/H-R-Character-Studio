import React from 'react';

interface StudioSvgDefsProps {
  inkHex: string;
  inkWidth: number;
}

export const StudioSvgDefs = React.memo(function StudioSvgDefs({
  inkHex,
  inkWidth,
}: StudioSvgDefsProps) {
  return (
    <defs>
      {/* 5 Pre-registered Vector Texture Patterns */}
      <pattern id="pat_flat_matte" width="16" height="16" patternUnits="userSpaceOnUse">
        <rect width="16" height="16" fill="transparent" />
      </pattern>

      <pattern id="pat_ribbed_knit" width="6" height="10" patternUnits="userSpaceOnUse">
        <line x1="2" y1="0" x2="2" y2="10" stroke="#2B1B17" strokeOpacity="0.14" strokeWidth="1.2" />
        <line x1="5" y1="0" x2="5" y2="10" stroke="#FFFDF8" strokeOpacity="0.18" strokeWidth="0.9" />
      </pattern>

      <pattern id="pat_striped_cotton" width="8" height="8" patternUnits="userSpaceOnUse">
        <line x1="0" y1="4" x2="8" y2="4" stroke="#2B1B17" strokeOpacity="0.13" strokeWidth="1.15" />
      </pattern>

      <pattern id="pat_woven_canvas" width="8" height="8" patternUnits="userSpaceOnUse">
        <path
          d="M0 4 H8 M4 0 V8"
          stroke="#2B1B17"
          strokeOpacity="0.12"
          strokeWidth="0.9"
          fill="none"
        />
        <rect x="0.8" y="0.8" width="1.6" height="1.6" fill="#FFFDF8" fillOpacity="0.12" />
      </pattern>

      <pattern id="pat_soft_wool" width="10" height="10" patternUnits="userSpaceOnUse">
        <circle cx="2.5" cy="2.5" r="1.1" fill="#FFFDF8" fillOpacity="0.16" />
        <circle cx="7.5" cy="7.5" r="1.2" fill="#2B1B17" fillOpacity="0.12" />
        <path
          d="M1 8 Q3 6 5 8 T9 8"
          stroke="#2B1B17"
          strokeOpacity="0.11"
          strokeWidth="0.9"
          fill="none"
        />
      </pattern>

      {/* Architectural Drafting Grid Patterns */}
      <pattern id="draft_grid_minor" width="24" height="24" patternUnits="userSpaceOnUse">
        <path
          d="M 24 0 L 0 0 0 24"
          fill="none"
          stroke="#4FB1A5"
          strokeOpacity="0.075"
          strokeWidth="1"
        />
      </pattern>
      <pattern id="draft_grid_major" width="120" height="120" patternUnits="userSpaceOnUse">
        <rect width="120" height="120" fill="url(#draft_grid_minor)" />
        <path
          d="M 120 0 L 0 0 0 120"
          fill="none"
          stroke="#4FB1A5"
          strokeOpacity="0.15"
          strokeWidth="1"
        />
      </pattern>

      {/* Warm Ivory Clay & Vinyl Toy 3D Cel Shading Gradients (#F4E7D8 + #3B281E) */}
      <linearGradient id="shade_vertical_soft" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FFFBF5" stopOpacity="0.22" />
        <stop offset="56%" stopColor="#FFFBF5" stopOpacity="0" />
        <stop offset="100%" stopColor="#9E7352" stopOpacity="0.20" />
      </linearGradient>

      <linearGradient id="shade_iso_34" x1="0.12" y1="0.06" x2="0.92" y2="0.92">
        <stop offset="0%" stopColor="#FFFDF9" stopOpacity="0.24" />
        <stop offset="48%" stopColor="#FFFDF9" stopOpacity="0" />
        <stop offset="80%" stopColor="#B38664" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#8F6344" stopOpacity="0.24" />
      </linearGradient>

      <radialGradient id="shade_joint_sphere" cx="35%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFF7EC" stopOpacity="0.26" />
        <stop offset="55%" stopColor="#DEC3A8" stopOpacity="0" />
        <stop offset="100%" stopColor="#8F6344" stopOpacity="0.22" />
      </radialGradient>

      {/* ==================================================================== */}
      {/* 2.1H ULTRA-CHIBI MANNEQUIN BASELINE SILHOUETTE TEMPLATES (H = 100)   */}
      {/* ==================================================================== */}
      {/* 1.0H Soft Squircle/Cheeky Chibi Head (106u wide x 100u tall, Y = -100..0) */}
      <g id="tpl_puffy_biscuit_front_34">
        <path d="M -2 -100 C 31 -100, 52 -79, 53 -46 C 54 -18, 39 -1, 10 0.5 C -22 1.8, -50 -10, -52 -42 C -54 -77, -33 -100, -2 -100 Z" />
      </g>

      <g id="tpl_puffy_biscuit_back_34">
        <path d="M 2 -100 C 33 -100, 54 -77, 52 -42 C 50 -10, 22 1.8, -10 0.5 C -39 -1, -54 -18, -53 -46 C -52 -79, -31 -100, 2 -100 Z" />
      </g>

      {/* Chunky Tapered 2.1H Arms (Upper 22u: 16->14.5w, Forearm 23u: 14.5->13w) with rounded joint caps */}
      <path
        id="tpl_upper_arm"
        d="M -8.0 0 C -8.0 -5.2, -4.6 -8.0, 0 -8.0 C 4.6 -8.0, 8.0 -5.2, 8.0 0 C 8.2 7.5, 7.8 15.2, 7.2 21.8 C 7.0 25.0, 3.8 27.0, 0 27.0 C -3.8 27.0, -7.0 25.0, -7.2 21.8 C -7.8 15.2, -8.2 7.5, -8.0 0 Z"
      />
      <path
        id="tpl_forearm"
        d="M -7.2 0 C -7.2 -4.6, -4.2 -7.0, 0 -7.0 C 4.2 -7.0, 7.2 -4.6, 7.2 0 C 7.4 7.8, 7.0 16.0, 6.4 22.8 C 6.1 25.4, 3.4 26.8, 0 26.8 C -3.4 26.8, -6.1 25.4, -6.4 22.8 C -7.0 16.0, -7.4 7.8, -7.2 0 Z"
      />

      {/* Rounded Cozy Mitten Hand (15u wide x 16u tall, soft inward thumb silhouette) */}
      <path
        id="tpl_hand_mitten_front"
        d="M -6.2 -0.5 C -5.8 -3.2, 5.8 -3.2, 6.2 -0.5 C 7.6 1.6, 8.8 4.4, 8.8 7.2 C 8.8 9.2, 7.2 10.2, 5.8 9.2 C 5.5 12.6, 3.2 15.6, -0.4 15.8 C -4.6 16.0, -7.2 13.0, -7.2 8.2 C -7.2 4.6, -6.8 1.6, -6.2 -0.5 Z"
      />
      <path
        id="tpl_hand_mitten_back"
        d="M -6.2 -0.5 C -5.8 -3.2, 5.8 -3.2, 6.2 -0.5 C 7.6 1.6, 8.8 4.4, 8.8 7.2 C 8.8 9.2, 7.2 10.2, 5.8 9.2 C 5.5 12.6, 3.2 15.6, -0.4 15.8 C -4.6 16.0, -7.2 13.0, -7.2 8.2 C -7.2 4.6, -6.8 1.6, -6.2 -0.5 Z"
      />

      {/* Short Sturdy Tapered 0.5H Legs (Thigh 22u: 20->18w, Calf 18u: 18->16w) */}
      <path
        id="tpl_thigh"
        d="M -10.0 0 C -10.0 -6.4, -5.8 -9.8, 0 -9.8 C 5.8 -9.8, 10.0 -6.4, 10.0 0 C 10.4 7.8, 9.8 15.8, 9.0 21.8 C 8.8 25.8, 4.8 28.0, 0 28.0 C -4.8 28.0, -8.8 25.8, -9.0 21.8 C -9.8 15.8, -10.4 7.8, -10.0 0 Z"
      />
      <path
        id="tpl_calf"
        d="M -9.0 0 C -9.0 -5.6, -5.2 -8.6, 0 -8.6 C 5.2 -8.6, 9.0 -5.6, 9.0 0 C 9.2 6.6, 8.6 13.4, 8.0 18.2 C 7.6 20.6, 4.2 21.8, 0 21.8 C -4.2 21.8, -7.6 20.6, -8.0 18.2 C -8.6 13.4, -9.2 6.6, -9.0 0 Z"
      />

      {/* Rounded Laceless Slip-On Clog/Bootie Foot (24u long x 12u tall, flat sole at Y = +10) */}
      <path
        id="tpl_foot"
        d="M -7.6 -1.8 C -3.8 -2.8, 3.6 -2.8, 7.6 -1.4 C 10.8 -0.2, 14.4 1.6, 16.0 4.6 C 17.0 6.6, 15.8 9.8, 12.6 10.0 C 6.6 10.2, -3.4 10.2, -7.4 9.8 C -9.6 9.4, -9.8 5.2, -8.8 0.8 C -8.4 -0.8, -8.0 -1.5, -7.6 -1.8 Z"
      />

      {/* ==================================================================== */}
      {/* LIMB SLEEVES, TROUSERS & FOOTWEAR OVERLAYS (2.1H CHUNKY CHIBI RIG)   */}
      {/* ==================================================================== */}
      <path
        id="tpl_slot_sleeve_upper_vol"
        d="M -9.4 0.4 C -9.4 -5.8, -5.2 -9.0, 0 -9.0 C 5.2 -9.0, 9.4 -5.8, 9.4 0.4 C 9.8 8.2, 9.2 16.0, 8.4 22.4 C 8.0 25.4, 4.4 27.2, 0 27.2 C -4.4 27.2, -8.0 25.4, -8.4 22.4 C -9.2 16.0, -9.8 8.2, -9.4 0.4 Z"
      />
      <path
        id="tpl_slot_sleeve_lower_shape"
        d="M -8.6 0.4 C -8.6 -5.0, -4.8 -8.0, 0 -8.0 C 4.8 -8.0, 8.6 -5.0, 8.6 0.4 C 8.8 8.0, 8.2 15.6, 7.6 22.2 C 7.2 24.8, 4.0 26.2, 0 26.2 C -4.0 26.2, -7.2 24.8, -7.6 22.2 C -8.2 15.6, -8.8 8.0, -8.6 0.4 Z"
      />
      <path
        id="tpl_slot_sleeve_lower_detail"
        d="M -7.6 19.0 Q 0 21.4 7.6 19.0"
        fill="none"
        strokeOpacity="0.45"
      />
      <g id="tpl_slot_sleeve_lower_vol">
        <use href="#tpl_slot_sleeve_lower_shape" />
        <use href="#tpl_slot_sleeve_lower_detail" />
      </g>
      {/* Rounded inner overlap cuff cap centered around WRIST_NEAR / WRIST_FAR (Layers 15 & 18) */}
      <g id="tpl_wrist_cuff_cap">
        <path d="M -7.5 -4.4 C -4.0 -6.4, 4.0 -6.4, 7.5 -4.4 C 8.7 -2.6, 8.6 1.0, 7.0 2.6 C 3.8 4.4, -3.8 4.4, -7.0 2.6 C -8.6 1.0, -8.7 -2.6, -7.5 -4.4 Z" />
        <path d="M -6.6 0.6 Q 0 2.8 6.6 0.6" fill="none" strokeOpacity="0.42" />
      </g>
      <path
        id="tpl_slot_leg_upper_vol"
        d="M -11.8 -3.6 C -11.8 -10.8, -6.6 -14.8, 0 -14.8 C 6.6 -14.8, 11.8 -10.8, 11.8 -3.6 C 12.1 5.6, 11.4 15.6, 10.4 22.6 C 10.0 26.4, 5.4 28.4, 0 28.4 C -5.4 28.4, -10.0 26.4, -10.4 22.6 C -11.4 15.6, -12.1 5.6, -11.8 -3.6 Z"
      />
      <path
        id="tpl_slot_leg_lower_shape"
        d="M -10.4 0.4 C -10.4 -6.0, -5.8 -9.4, 0 -9.4 C 5.8 -9.4, 10.4 -6.0, 10.4 0.4 C 10.6 7.0, 10.0 13.8, 9.2 18.6 C 8.8 21.0, 4.8 22.4, 0 22.4 C -4.8 22.4, -8.8 21.0, -9.2 18.6 C -10.0 13.8, -10.6 7.0, -10.4 0.4 Z"
      />
      <path
        id="tpl_slot_leg_lower_detail"
        d="M -9.2 15.8 Q 0 18.2 9.2 15.8"
        fill="none"
        strokeOpacity="0.42"
      />
      <g id="tpl_slot_leg_lower_vol">
        <use href="#tpl_slot_leg_lower_shape" />
        <use href="#tpl_slot_leg_lower_detail" />
      </g>
      <g id="tpl_slot_boot_vol">
        <path d="M -8.8 -2.8 C -4.4 -3.8, 4.0 -3.8, 8.6 -2.2 C 11.8 -0.8, 15.4 1.2, 17.0 4.4 C 18.0 6.8, 16.8 10.2, 13.6 10.5 C 7.2 10.8, -3.8 10.8, -8.4 10.2 C -10.8 9.8, -10.8 5.2, -9.8 0.4 C -9.4 -1.2, -9.0 -2.2, -8.8 -2.8 Z" />
        <path d="M -9.2 7.8 Q 3.8 8.8 16.2 7.6" fill="none" strokeOpacity="0.52" />
      </g>
      <g id="tpl_slot_sneaker_vol">
        <path d="M -8.6 -2.2 C -4.2 -3.2, 3.8 -3.2, 8.4 -1.6 C 11.6 -0.2, 15.2 1.6, 16.8 4.6 C 17.8 6.8, 16.6 10.0, 13.4 10.3 C 7.2 10.6, -3.6 10.6, -8.2 10.0 C -10.6 9.6, -10.6 5.2, -9.6 0.6 Z" />
        <path d="M -9.2 7.6 Q 3.8 8.6 16.4 7.4 L 15.4 10.0 Q 3.8 10.9 -8.2 10.0 Z" fill="#F7F1E5" />
        <path d="M 10.0 1.8 C 13.6 2.8, 16.2 4.8, 16.6 7.4 L 10.4 7.6 Z" fill="#F7F1E5" fillOpacity="0.88" />
      </g>

      {/* ==================================================================== */}
      {/* TORSO TOPS (anchored at chest_pivot Y = -85 for 44->56w Bean Torso)  */}
      {/* ==================================================================== */}
      <g id="tpl_top_sweater_front34">
        <path d="M -16 -25.5 C -6 -28, 6 -28, 16 -25.5 C 26 -21, 30 2, 29 31 C 16 37.5, -16 37.5, -29 31 C -30 2, -26 -21, -16 -25.5 Z" />
        <path d="M -13 -25.2 Q 1 -17 13 -25.2" fill="none" strokeOpacity="0.65" />
        <path d="M -27 25.5 Q 1 30.5 27 25.5" fill="none" strokeOpacity="0.5" />
      </g>
      <g id="tpl_top_sweater_rear34">
        <path d="M -15.5 -25.5 C -6 -28, 6 -28, 15.5 -25.5 C 25.5 -21, 29.5 2, 28.5 31 C 15.5 37.5, -15.5 37.5, -28.5 31 C -29.5 2, -25.5 -21, -15.5 -25.5 Z" />
        <path d="M -12 -24 Q 1 -20 12 -24" fill="none" strokeOpacity="0.55" />
        <path d="M -26 25.5 Q 1 30 26 25.5" fill="none" strokeOpacity="0.45" />
      </g>

      <g id="tpl_top_shirt_front34">
        <path d="M -16 -25 C -6 -27.5, 6 -27.5, 16 -25 C 25.5 -20.5, 29.5 2, 28.5 30.5 C 16 36.5, -16 36.5, -28.5 30.5 C -29.5 2, -25.5 -20.5, -16 -25 Z" />
        <path d="M -12.5 -25.2 L 0 -16 L -14 -12.5 Z M 12.5 -25.2 L 2 -16 L 14 -12.5 Z" fill="#FFFDF8" fillOpacity="0.72" />
        <line x1="3.5" y1="-15.5" x2="3.5" y2="32" fill="none" strokeOpacity="0.55" />
        <circle cx="3.5" cy="-6" r="1.6" fill="#3B281E" stroke="none" />
        <circle cx="3.5" cy="6" r="1.6" fill="#3B281E" stroke="none" />
        <circle cx="3.5" cy="18" r="1.6" fill="#3B281E" stroke="none" />
      </g>
      <g id="tpl_top_shirt_rear34">
        <path d="M -15.5 -25 C -6 -27.5, 6 -27.5, 15.5 -25 C 25 -20.5, 29 2, 28 30.5 C 15.5 36.5, -15.5 36.5, -28 30.5 C -29 2, -25 -20.5, -15.5 -25 Z" />
        <path d="M -18 -14 Q 1 -10 18 -14" fill="none" strokeOpacity="0.42" />
      </g>

      <g id="tpl_top_cardigan_front34">
        <path d="M -14 -25 L 14 -25 L 20 32 L -20 32 Z" fill="#F7F1E5" />
        <path d="M -16 -25.5 C -9 -25.5, -3 -16, 2.5 -5 L 2.5 33 C -10 35, -21 33, -28.5 30 C -30 2, -26 -20.5, -16 -25.5 Z" />
        <path d="M 16 -25.5 C 10 -25.5, 5.5 -16, 2.5 -5 L 2.5 33 C 12 35, 22 33, 28.5 30 C 30 2, 26 -20.5, 16 -25.5 Z" />
        <circle cx="6.5" cy="6" r="1.6" fill="#3B281E" stroke="none" />
        <circle cx="6.5" cy="18" r="1.6" fill="#3B281E" stroke="none" />
      </g>
      <g id="tpl_top_cardigan_rear34">
        <path d="M -15.5 -25.5 C -6 -28, 6 -28, 15.5 -25.5 C 25.5 -21, 29.5 2, 28.5 31.5 C 15.5 37.5, -15.5 37.5, -28.5 31.5 C -29.5 2, -25.5 -21, -15.5 -25.5 Z" />
        <path d="M -26 25.5 Q 1 30.5 26 25.5" fill="none" strokeOpacity="0.48" />
      </g>

      <g id="tpl_top_hoodie_front34">
        <path d="M -17 -25.5 C -6.5 -28.5, 6.5 -28.5, 17 -25.5 C 27 -20.5, 31 2.5, 30 32 C 17 38.5, -17 38.5, -30 32 C -31 2.5, -27 -20.5, -17 -25.5 Z" />
        <path d="M -15 -25 Q 1 -14 15 -25" fill="none" strokeOpacity="0.7" />
        <path d="M -3.5 -16 L -4.5 -2 M 5 -16 L 6 -2" fill="none" stroke="#F7F1E5" strokeWidth="1.6" />
        <path d="M -14 11 L 16 11 L 19 25 Q 1 28.5 -18 25 Z" fill="#000000" fillOpacity="0.09" />
      </g>
      <g id="tpl_top_hoodie_rear34">
        <path d="M -16.5 -25.5 C -6.5 -28.5, 6.5 -28.5, 16.5 -25.5 C 26.5 -20.5, 30.5 2.5, 29.5 32 C 16.5 38.5, -16.5 38.5, -29.5 32 C -30.5 2.5, -26.5 -20.5, -16.5 -25.5 Z" />
        <path d="M -17 -25 C -19 -11, -10 -3, 0 -2 C 10 -3, 19 -11, 17 -25 Q 0 -19 -17 -25 Z" />
      </g>

      {/* ==================================================================== */}
      {/* APRONS (anchored at apronSpring = pelvis_root + (0, -14), Y = -76)   */}
      {/* ==================================================================== */}
      <g id="tpl_apron_bib_front34">
        <path d="M -12 -22 L -13 -34 M 12 -22 L 13 -34" fill="none" strokeWidth="3.2" />
        <path d="M -14 -23 L 15 -23 L 18 2 C 25 6, 29 20, 28 36 C 14 42, -14 42, -28 36 C -29 20, -25 6, -18 2 Z" />
        <rect x="-12" y="12" width="24" height="13" rx="3.2" fill="#000000" fillOpacity="0.1" />
        <line x1="0.5" y1="12" x2="0.5" y2="25" strokeOpacity="0.45" />
      </g>
      <g id="tpl_apron_bib_rear34">
        <path d="M -13 -33 L 14 2 M 13 -33 L -14 2" fill="none" strokeWidth="3.2" />
        <path d="M -22 1 Q 0 5 22 1 L 24 34 Q 0 39 -24 34 Z" />
        <path d="M 0 1 C -9 -5, -13 4, -2 3 C -12 7, -9 14, 0 6 C 9 14, 12 7, 2 3 C 13 4, 9 -5, 0 1 Z" />
      </g>

      <g id="tpl_apron_waist_front34">
        <path d="M -25 1 Q 0 5 25 1 C 29 14, 29 26, 27.5 36 C 14 42, -14 42, -27.5 36 C -29 26, -29 14, -25 1 Z" />
        <rect x="-13" y="11" width="26" height="12.5" rx="2.8" fill="#000000" fillOpacity="0.09" />
      </g>
      <g id="tpl_apron_waist_rear34">
        <path d="M -23.5 1 Q 0 5 23.5 1 L 25.5 34 Q 0 39 -25.5 34 Z" />
        <path d="M 0 1.5 C -9 -4.5, -12.5 4, -2 3 C -11 7, -9 13.5, 0 6 C 9 13.5, 11 7, 2 3 C 12.5 4, 9 -4.5, 0 1.5 Z" />
      </g>

      {/* ==================================================================== */}
      {/* CROSSBODY BAGS & STRAPS (anchored at chest_pivot Y = -85)            */}
      {/* ==================================================================== */}
      <g id="tpl_bag_satchel_front34">
        <path d="M -16 -24 C -4 -8, 11 10, 24 26 L 19 30 C 6 14, -9 -4, -21 -20 Z" />
        <rect x="14" y="21" width="19" height="15" rx="4.2" />
        <path d="M 14 26.5 Q 23.5 30 33 26.5" fill="none" strokeOpacity="0.65" />
        <rect x="22" y="27.5" width="3.5" height="3.5" rx="0.9" fill="#E3B261" />
      </g>
      <g id="tpl_bag_satchel_rear34">
        {/* Matches 03 SE front diagonal direction (top-left -X shoulder -> bottom-right +X hip) for seamless 360° turnaround continuity */}
        <path d="M -16 -24 C -4 -8, 11 10, 24 26 L 19 30 C 6 14, -9 -4, -21 -20 Z" />
        <rect x="14" y="21" width="19" height="15" rx="4.2" />
      </g>

      <g id="tpl_bag_tote_front34">
        <path d="M -16 -24 C -3 -7, 9 11, 22 27 L 17 31 C 4 15, -8 -3, -21 -20 Z" />
        <path d="M 13 23 L 31 23 L 29 38 Q 22 41 15 38 Z" />
      </g>
      <g id="tpl_bag_tote_rear34">
        {/* Matches 03 SE front diagonal direction (top-left -X shoulder -> bottom-right +X hip) for seamless 360° turnaround continuity */}
        <path d="M -16 -24 C -3 -7, 9 11, 22 27 L 17 31 C 4 15, -8 -3, -21 -20 Z" />
        <path d="M 13 23 L 31 23 L 29 38 Q 22 41 15 38 Z" />
      </g>

      {/* ==================================================================== */}
      {/* HELD CAFÉ PROPS (anchored at prop_socket / nearHand 0,0)             */}
      {/* ==================================================================== */}
      <g id="tpl_prop_latte_mug">
        <path d="M 6 -5 C 12 -5, 12 3, 6 3" fill="none" strokeWidth="2.8" />
        <path d="M -7 -9 L 7 -9 L 6 4 C 6 7, -6 7, -6 4 Z" />
        <ellipse cx="0" cy="-9" rx="7" ry="2.2" fill="#5C3A21" />
        <path
          d="M -2 -13 Q -4 -17 -1 -20 M 2 -14 Q 4 -18 1 -21"
          fill="none"
          stroke="#F7F1E5"
          strokeOpacity="0.72"
          strokeWidth="1.4"
        />
      </g>

      <g id="tpl_prop_serving_tray">
        <ellipse cx="3" cy="2" rx="18" ry="6.2" />
        <ellipse cx="3" cy="0.6" rx="15" ry="4.5" fill="#000000" fillOpacity="0.12" stroke="none" />
        <path d="M -5 -7 L 3 -7 L 2 0 C 2 2, -4 2, -4 0 Z" fill="#F7F1E5" />
        <ellipse cx="-1" cy="-7" rx="4" ry="1.4" fill="#5C3A21" />
        <ellipse cx="10" cy="-1.5" rx="5.5" ry="3.2" fill="#E3B261" />
      </g>

      <g id="tpl_prop_book">
        <path d="M -8 -9 L 8 -12 L 11 7 L -5 10 Z" />
        <path d="M -5 10 L 11 7 L 10 10 L -6 13 Z" fill="#F7F1E5" />
        <line x1="-2" y1="-6" x2="6" y2="-7.5" stroke="#E3B261" strokeWidth="1.8" />
        <path d="M 2 9 L 3 15 L 5 12 L 7 15 L 6 8.5" fill="#C4512D" />
      </g>

      <g id="tpl_prop_pastry_bag">
        <path d="M -7 -10 C -4 -18, 4 -18, 7 -10 C 4 -7, -4 -7, -7 -10 Z" fill="#E3B261" />
        <path d="M -9 -10 L 9 -10 L 7 11 L -7 11 Z" />
        <path d="M -9 -6 L 9 -6" fill="none" strokeOpacity="0.4" />
        <circle cx="0" cy="2" r="3" fill="#C4512D" stroke="none" />
      </g>

      {/* ==================================================================== */}
      {/* HEAD, HAIR, FACE & HEADWEAR TEMPLATES (fitted to 106x100 1.0H Head)  */}
      {/* ==================================================================== */}
      <g id="tpl_short_bob_back_front34" transform="scale(1.01 0.99)">
        <path d="M -3 -102 C 33 -102, 54 -79, 55 -40 C 56 -16, 52 2, 43 8 C 36 11, 28 7, 25 2 C 12 5, -14 6, -34 10 C -46 12, -55 3, -55 -20 C -55 -25, -49 -27, -49 -32 C -49 -37, -55 -39, -56 -44 C -57 -78, -36 -102, -3 -102 Z" />
      </g>
      {/* Front side-locks split for medium bob (Rule 3): drapes over upper shoulders at Z17 in 03 SE / 04 SW while rear curtain renders at Z01 */}
      <g id="tpl_short_bob_sidelocks_front34" transform="scale(1.01 0.99)">
        <path d="M -42 -24 C -46 -11, -44 1, -34 8 C -28 11, -22 9, -24 2 C -27 -5, -32 -12, -34 -20 C -36 -25, -39 -27, -42 -24 Z" />
        <path d="M 42 -28 C 46 -14, 44 -2, 35 6 C 29 10, 23 8, 25 1 C 28 -6, 33 -14, 35 -23 C 37 -28, 40 -31, 42 -28 Z" />
      </g>
      <g id="tpl_short_bob_back_rear34" transform="scale(1.01 0.99)">
        {/* Soft, tapered rounded chibi bob curve with zero sharp neck box corners and full ear coverage */}
        <path d="M 0 -102 C 35 -102, 55 -78, 54 -38 C 53 -15, 45 2, 27 9.5 C 11 15.0, -11 15.0, -27 9.5 C -45 2, -54 -15, -55 -38 C -56 -78, -35 -102, 0 -102 Z" />
        <path
          d="M -27 3.2 C -9 9.8, 9 9.8, 27 3.2 M -15 -94 C -26 -68, -28 -30, -20 4 M 15 -94 C 25 -68, 27 -30, 19 4"
          fill="none"
          strokeOpacity="0.28"
        />
      </g>

      <g id="tpl_low_bun_back_front34" transform="scale(1.01 0.99)">
        <circle cx="-48" cy="-14" r="16.5" />
        <path d="M -2 -101 C 32 -101, 52 -78, 52 -42 C 52 -16, 36 -1, 12 1 C -16 2, -45 -9, -51 -36 C -54 -72, -34 -101, -2 -101 Z" />
      </g>
      <g id="tpl_low_bun_back_rear34" transform="scale(1.01 0.99)">
        <path d="M 0 -101 C 34 -101, 53 -77, 52.5 -43 C 52 -38, 46 -37, 46 -31 C 46 -25, 51.8 -24, 52.2 -19 C 50.5 -7, 34 1, 6 2 C -24 3, -49 -12, -52 -40 C -54 -77, -34 -101, 0 -101 Z" />
        <path d="M -36 -30 C -52 -32, -62 -18, -56 -4 C -50 9, -30 9, -23 -3 C -18 -13, -24 -28, -36 -30 Z" />
        <path
          d="M -46 -22 C -38 -20, -34 -12, -39 -5 M -16 -96 C -26 -72, -28 -44, -22 -22 M 16 -95 C 24 -72, 26 -46, 20 -20"
          fill="none"
          strokeOpacity="0.3"
        />
      </g>

      <g id="tpl_wavy_long_back_front34" transform="scale(1.01 0.99)">
        <path d="M -2 -102 C 34 -102, 55 -78, 56 -38 C 57 -14, 62 4, 54 19 C 47 30, 34 26, 29 17 C 16 24, -10 26, -28 22 C -38 29, -54 27, -59 13 C -64 -2, -56 -20, -55 -40 C -54 -78, -35 -102, -2 -102 Z" />
      </g>
      {/* Front side-locks split for long hair: drapes gracefully OVER shoulders (Z17) in 03 SE / 04 SW while back curtain renders at Z01 */}
      <g id="tpl_wavy_long_sidelocks_front34" transform="scale(1.01 0.99)">
        <path d="M -42 -26 C -48 -10, -47 8, -36 20 C -29 27, -20 25, -21 15 C -24 6, -31 -5, -34 -18 C -36 -25, -39 -29, -42 -26 Z" />
        <path d="M 43 -32 C 49 -14, 48 6, 38 18 C 32 25, 22 23, 23 13 C 26 4, 33 -8, 36 -22 C 38 -29, 41 -34, 43 -32 Z" />
      </g>
      <g id="tpl_wavy_long_back_rear34" transform="scale(1.01 0.99)">
        {/* Continuous rear long hair curtain fully covering ears in 01 NE / 02 NW */}
        <path d="M 0 -102 C 35 -102, 55 -77, 55 -36 C 56 -10, 61 12, 52 24 C 44 33, 31 28, 25 20 C 12 28, -12 28, -25 20 C -32 29, -46 33, -54 22 C -62 10, -56 -10, -55 -38 C -54 -77, -35 -102, 0 -102 Z" />
        <path
          d="M -22 -94 C -34 -62, -38 -20, -34 14 M 0 -98 C -4 -60, -4 -18, 0 18 M 22 -94 C 32 -62, 36 -20, 32 14"
          fill="none"
          strokeOpacity="0.28"
        />
      </g>

      {/* Faces */}
      <g id="tpl_face_cozy_dots" transform="scale(1.00 0.98)">
        <path d="M -18 -47 Q -12 -50 -6 -47" fill="none" strokeWidth="1.9" />
        <path d="M 16 -47 Q 22 -50 28 -47" fill="none" strokeWidth="1.9" />
        <ellipse cx="-11.5" cy="-35.5" rx="3.4" ry="4.6" />
        <ellipse cx="21.5" cy="-35.5" rx="3.4" ry="4.6" />
        <circle cx="-12.6" cy="-37.2" r="1.15" fill="#FFFDF8" stroke="none" />
        <circle cx="20.4" cy="-37.2" r="1.15" fill="#FFFDF8" stroke="none" />
        <path d="M 6.5 -28.5 Q 8.5 -26.2 6.2 -24.5" fill="none" strokeWidth="1.6" />
        <path d="M 0.5 -19.5 Q 5.8 -14.8 11.2 -19.5" fill="none" strokeWidth="2.0" />
      </g>
      <g id="tpl_face_side_peek_rear34" transform="scale(1.00 0.98)">
        <path d="M 32.5 -47.2 Q 37.8 -49.5 41.5 -46.8" fill="none" strokeWidth="1.8" />
        <ellipse cx="37.2" cy="-36.2" rx="2.1" ry="3.8" />
        <circle cx="37.8" cy="-37.6" r="0.85" fill="#FFFDF8" stroke="none" />
      </g>

      <g id="tpl_face_happy_arcs" transform="scale(1.00 0.98)">
        <path d="M -18 -46 Q -12 -49 -6 -46" fill="none" strokeWidth="1.8" />
        <path d="M 16 -46 Q 22 -49 28 -46" fill="none" strokeWidth="1.8" />
        <path d="M -16.5 -34.5 Q -11.5 -41.5 -6.5 -34.5" fill="none" strokeWidth="2.4" />
        <path d="M 16.5 -34.5 Q 21.5 -41.5 26.5 -34.5" fill="none" strokeWidth="2.4" />
        <path d="M 6.5 -28.2 Q 8.5 -26.0 6.2 -24.4" fill="none" strokeWidth="1.6" />
        <path d="M -0.5 -20.2 Q 6.0 -19.2 12.2 -20.2 C 11.5 -12.8, 0.5 -12.8, -0.5 -20.2 Z" fill="#C4512D" />
      </g>

      <g id="tpl_face_glasses_scholar" transform="scale(1.00 0.98)">
        <ellipse cx="-11.5" cy="-35.5" rx="3.1" ry="4.2" />
        <ellipse cx="21.5" cy="-35.5" rx="3.1" ry="4.2" />
        <circle cx="-12.5" cy="-37.0" r="1.05" fill="#FFFDF8" stroke="none" />
        <circle cx="20.5" cy="-37.0" r="1.05" fill="#FFFDF8" stroke="none" />
        <path d="M 6.5 -27.8 Q 8.3 -25.8 6.2 -24.2" fill="none" strokeWidth="1.5" />
        <path d="M 1.2 -19.2 Q 6.0 -15.4 10.8 -19.2" fill="none" strokeWidth="1.9" />
        <circle cx="-11.5" cy="-35.2" r="11.2" fill="#FFFDF8" fillOpacity="0.16" strokeWidth="1.65" />
        <circle cx="21.5" cy="-35.2" r="11.2" fill="#FFFDF8" fillOpacity="0.16" strokeWidth="1.65" />
        <path d="M -0.3 -36.2 Q 5.0 -38.4 10.3 -36.2" fill="none" strokeWidth="1.65" />
        <path d="M -22.7 -36.2 L -48.0 -33.5" fill="none" strokeWidth="1.65" />
      </g>
      <g id="tpl_face_glasses_side_rear34" transform="scale(1.00 0.98)">
        <ellipse cx="44.2" cy="-35.5" rx="4.2" ry="9.8" fill="#FFFDF8" fillOpacity="0.18" strokeWidth="1.65" />
        <path d="M 40.0 -35.8 L 26.0 -34.2" fill="none" strokeWidth="1.75" />
      </g>

      {/* Hair Front */}
      <g id="tpl_hair_front_parted_curtain" transform="scale(1.01 0.99)">
        <path d="M -3 -102 C 28 -102, 50 -81, 52 -46 C 52 -34, 49 -25, 45 -22 C 44 -36, 37 -52, 23 -63 C 16 -53, 8 -46, 2 -44 C 5 -54, 7 -64, 6 -72 C -4 -57, -19 -46, -34 -42 C -36 -28, -35 -14, -31 -4 C -42 -9, -51 -24, -52 -45 C -53 -79, -33 -102, -3 -102 Z" />
      </g>
      <g id="tpl_hair_side_fringe_rear34" transform="scale(1.01 0.99)">
        <path d="M -4 -101 C 22 -101, 41 -84, 45 -54 C 46 -46, 44 -39, 41 -36 C 39 -48, 33 -58, 24 -64 C 22 -52, 19 -40, 15 -28 C 9 -36, 6 -48, 6 -60 C -2 -68, -6 -84, -4 -101 Z" />
      </g>
      <g id="tpl_hair_front_blunt_fringe" transform="scale(1.01 0.99)">
        <path d="M -3 -102 C 29 -102, 51 -80, 52 -45 C 52 -33, 49 -24, 45 -21 C 44 -35, 39 -48, 32 -55 C 24 -51, 15 -50, 7 -52 C 2 -49, -6 -49, -12 -52 C -20 -49, -28 -50, -34 -54 C -36 -36, -34 -18, -30 -5 C -42 -10, -51 -25, -52 -46 C -53 -80, -33 -102, -3 -102 Z" />
      </g>
      <g id="tpl_hair_front_messy_tuft" transform="scale(1.01 0.99)">
        <path d="M -12 -108 C -4 -104, 2 -101, 6 -107 C 14 -103, 21 -98, 25 -102 C 38 -94, 51 -77, 53 -52 C 57 -49, 60 -44, 55 -40 C 52 -33, 48 -26, 44 -23 C 43 -36, 38 -48, 30 -56 C 26 -48, 21 -44, 17 -43 C 18 -50, 17 -56, 14 -61 C 7 -50, -2 -44, -9 -43 C -7 -50, -6 -56, -8 -61 C -17 -51, -27 -46, -35 -45 C -36 -31, -34 -16, -30 -6 C -42 -11, -51 -24, -52 -42 C -58 -44, -61 -50, -54 -55 C -52 -78, -39 -96, -21 -102 C -18 -105, -15 -107, -12 -108 Z" />
      </g>

      {/* Headwear (Rule 2: Universal 3/4 Isometric Projection — +15% crown/detail facing offset toward +X;
          front lower brim/cuff curves DOWN across the brow; rear lower rim/cuff arches UP across the back of the skull) */}
      <g id="tpl_hat_newsboy_front34" transform="scale(1.01 0.98)">
        <path d="M 4 -116 C 36 -116, 57 -97, 56 -70 C 55 -60, 44 -54, 24 -53 C -4 -52, -43 -58, -56 -69 C -59 -95, -32 -116, 4 -116 Z" />
        {/* Downward-curved brow bill biased forward-right (+X) */}
        <path d="M -22 -67 C 4 -71, 38 -69, 61 -58 C 65 -55, 60 -48, 46 -46 C 22 -44, -10 -50, -26 -60 C -29 -63, -27 -66, -22 -67 Z" />
        {/* Crown button & panel seams shifted +15% (+9u) toward facing direction (+X) */}
        <ellipse cx="9" cy="-115" rx="4.5" ry="2.6" />
        <path
          d="M 9 -113 C -18 -102, -34 -85, -36 -66 M 9 -113 C -2 -98, -6 -81, -4 -66 M 9 -113 C 22 -97, 28 -81, 27 -65 M 9 -113 C 38 -101, 47 -84, 46 -64"
          fill="none"
          strokeOpacity="0.45"
        />
      </g>
      <g id="tpl_hat_newsboy_rear34" transform="scale(1.01 0.98)">
        {/* Rear cap crown with lower rim arching UPWARD across the back of the skull */}
        <path d="M 5 -116 C 38 -115, 58 -95, 56 -66 C 46 -71, 24 -74, 2 -74 C -24 -74, -46 -68, -56 -62 C -58 -92, -32 -116, 5 -116 Z" />
        {/* Front bill peeking on facing +X side */}
        <path d="M 48 -67 C 57 -65, 62 -60, 59 -55 C 55 -52, 47 -54, 44 -58" />
        {/* Rear cinch strap curving UP along the back skull contour, shifted +15% toward +X */}
        <path d="M -8 -74 Q 7 -77 22 -73 L 22 -66 Q 7 -70 -8 -67 Z" />
        <ellipse cx="9" cy="-115" rx="4.5" ry="2.6" />
        <path
          d="M 9 -113 C -20 -102, -36 -83, -37 -67 M 9 -113 C -2 -97, -6 -82, -5 -74 M 9 -113 C 22 -96, 26 -82, 26 -72 M 9 -113 C 38 -101, 47 -84, 47 -67"
          fill="none"
          strokeOpacity="0.45"
        />
      </g>

      <g id="tpl_hat_beanie_front34" transform="scale(1.01 0.98)">
        {/* Crown dome biased +15% toward facing +X */}
        <path d="M 5 -115 C 33 -114, 51 -94, 52 -68 L -53 -70 C -50 -96, -26 -116, 5 -115 Z" />
        {/* Folded knit cuff curving DOWNWARD across the brow */}
        <path d="M -53 -75 C -24 -65, 24 -63, 52 -72 C 55 -63, 54 -53, 50 -49 C 24 -42, -24 -43, -51 -53 C -55 -57, -56 -67, -53 -75 Z" />
        {/* 3/4 cylindrical rib seams shifted +15% toward facing +X */}
        <path
          d="M -37 -69 Q -38 -59 -36 -50 M -20 -66 Q -21 -56 -19 -47 M -2 -64 Q -2 -54 -1 -45 M 16 -65 Q 17 -55 16 -46 M 32 -67 Q 34 -57 32 -48 M 44 -70 Q 46 -60 44 -51"
          fill="none"
          strokeOpacity="0.42"
        />
      </g>
      <g id="tpl_hat_beanie_rear34" transform="scale(1.01 0.98)">
        {/* Rear beanie dome biased +15% toward facing +X */}
        <path d="M 5 -115 C 33 -114, 51 -94, 52 -66 L -53 -64 C -50 -93, -26 -116, 5 -115 Z" />
        {/* Folded knit cuff arching UPWARD across the back of the skull */}
        <path d="M -53 -70 C -24 -81, 22 -82, 52 -73 C 55 -64, 54 -54, 50 -52 C 22 -63, -24 -62, -51 -50 C -55 -54, -56 -63, -53 -70 Z" />
        {/* 3/4 cylindrical rear rib seams following upward skull curve */}
        <path
          d="M -37 -74 Q -39 -64 -37 -55 M -20 -78 Q -21 -68 -20 -59 M -2 -80 Q -2 -70 -2 -61 M 16 -79 Q 17 -69 16 -60 M 32 -77 Q 34 -67 32 -58 M 44 -74 Q 46 -64 44 -55"
          fill="none"
          strokeOpacity="0.42"
        />
      </g>

      <g id="tpl_hat_visor_front34" transform="scale(1.01 0.98)">
        {/* Front visor band curving DOWNWARD across the brow */}
        <path d="M -51 -71 C -22 -61, 24 -59, 51 -67 L 51 -55 C 24 -47, -22 -49, -51 -59 Z" />
        <path d="M -18 -61 C 8 -65, 40 -62, 62 -50 C 65 -47, 58 -41, 44 -40 C 20 -39, -6 -45, -22 -55 Z" />
      </g>
      <g id="tpl_hat_visor_rear34" transform="scale(1.01 0.98)">
        {/* Rear visor band arching UPWARD across the back of the skull */}
        <path d="M -51 -60 C -22 -72, 24 -73, 51 -64 L 51 -52 C 24 -61, -22 -60, -51 -48 Z" />
        <path d="M -7 -71 Q 8 -74 22 -70 L 22 -61 Q 8 -65 -7 -62 Z" />
        <path d="M 48 -60 C 56 -58, 61 -53, 57 -49 C 53 -46, 46 -48, 44 -52" />
      </g>

      <g id="tpl_hat_beret_front34" transform="scale(1.01 0.98)">
        {/* Plump beret crown biased +15% toward facing +X with downward-curved brow band */}
        <path d="M -54 -73 C -59 -99, -22 -118, 16 -114 C 50 -110, 64 -91, 52 -71 C 28 -58, -28 -59, -54 -73 Z" />
        <path d="M -50 -72 C -22 -62, 24 -60, 48 -69 L 46 -60 C 24 -52, -22 -53, -48 -63 Z" />
        <path d="M 9 -114 L 13 -122" fill="none" strokeWidth="3.2" />
      </g>
      <g id="tpl_hat_beret_rear34" transform="scale(1.01 0.98)">
        {/* Rear beret crown biased +15% toward facing +X with band arching UPWARD across the back of the skull */}
        <path d="M -54 -67 C -59 -95, -22 -118, 16 -114 C 50 -110, 64 -92, 53 -69 C 28 -77, -26 -76, -54 -67 Z" />
        <path d="M -50 -68 C -22 -77, 24 -78, 49 -70 L 47 -61 C 24 -69, -22 -68, -48 -59 Z" />
        <path d="M 9 -114 L 13 -122" fill="none" strokeWidth="3.2" />
      </g>

      {/* Pure-Vector White Die-Cut Sticker Outline Filter (#F7F1E5) */}
      <filter id="vector-sticker-cutout" x="-26%" y="-20%" width="152%" height="140%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="4.8" result="DILATED_OUTER" />
        <feFlood floodColor="#F7F1E5" floodOpacity="1" result="CREAM_FILL" />
        <feComposite in="CREAM_FILL" in2="DILATED_OUTER" operator="in" result="CREAM_SILHOUETTE" />

        <feMorphology in="SourceAlpha" operator="dilate" radius="5.6" result="DILATED_BEVEL" />
        <feFlood floodColor={inkHex} floodOpacity="0.24" result="BEVEL_INK" />
        <feComposite in="BEVEL_INK" in2="DILATED_BEVEL" operator="in" result="BEVEL_RING" />

        <feOffset in="DILATED_BEVEL" dx="2" dy="3.2" result="SHADOW_OFFSET" />
        <feFlood floodColor="#070E0E" floodOpacity="0.40" result="SHADOW_COLOR" />
        <feComposite in="SHADOW_COLOR" in2="SHADOW_OFFSET" operator="in" result="DROP_SHADOW" />

        <feMerge>
          <feMergeNode in="DROP_SHADOW" />
          <feMergeNode in="BEVEL_RING" />
          <feMergeNode in="CREAM_SILHOUETTE" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>

      <g id="hr_ink_meta" data-ink={inkHex} data-width={inkWidth} />
    </defs>
  );
});
