export type Direction4 = 'NE' | 'NW' | 'SE' | 'SW';
export type ViewOrientation = 'FRONT_34' | 'BACK_34';
export type ActiveViewFilter = 'ALL' | Direction4;

export type MannequinFinishId = 'FELTED_WOOL' | 'GREYSCALE_STUDY';

export type ColorMediumId =
  | 'felted_wool'
  | 'pastel_chalk'
  | 'watercolor'
  | 'oil_painting'
  | 'copic_marker';

export type SwatchPaletteId =
  | 'hearth_roast'
  | 'pastel_chalk'
  | 'watercolor'
  | 'oil_impasto'
  | 'copic_markers'
  | 'earth_wool';

export interface ColorSwatchDef {
  name: string;
  hex: string;
  code?: string;
}

export interface ColorPaletteCollection {
  id: SwatchPaletteId;
  label: string;
  shortLabel: string;
  recommendedMedium: ColorMediumId;
  desc: string;
  swatches: ColorSwatchDef[];
}

export type AnimPresetId =
  | 'Idle'
  | 'Walk Waddle'
  | 'Hop Turn'
  | 'Carry Serve'
  | 'Wash Sink'
  | 'Sit & Sip'
  | 'Break Rest';

export type CapsuleNodeId =
  | 'root'
  | 'farFoot'
  | 'nearFoot'
  | 'farHip'
  | 'nearHip'
  | 'pelvisCenter'
  | 'bodyCom'
  | 'chestCrossbar'
  | 'neckJoint'
  | 'farElbow'
  | 'nearElbow'
  | 'farHand'
  | 'nearHand'
  | 'headFace'
  | 'crownAnchor';

export type CapsuleLayerId =
  | 'L01'
  | 'L02'
  | 'L03'
  | 'L04'
  | 'L05'
  | 'L06'
  | 'L07'
  | 'L08'
  | 'L09'
  | 'L10'
  | 'L11'
  | 'L12';

export type LayerGroupId = 'BASE' | 'BODY' | 'FACE_HAIR' | 'PROPS';

export type WardrobeCategoryId =
  | 'ARCHETYPE'
  | 'HAIR'
  | 'FACE'
  | 'OUTFIT'
  | 'FOOTWEAR'
  | 'BASE_NUBS'
  | 'PROPS';

export type WardrobeSlotId =
  | 'bodyArchetype'
  | 'hairBack'
  | 'hairFront'
  | 'hairSide'
  | 'hairExtension'
  | 'hairAccessory'
  | 'headwear'
  | 'face'
  | 'eyewear'
  | 'facialHair'
  | 'faceDetail'
  | 'garment'
  | 'outerwear'
  | 'apron'
  | 'neckwear'
  | 'waistBelt'
  | 'scarfOrBag'
  | 'footwear'
  | 'legwear'
  | 'wristwear'
  | 'woolBase'
  | 'feet'
  | 'mainProp'
  | 'offHandProp';

export type BodyArchetypeId =
  | 'classic_bean'
  | 'petite_mochi'
  | 'tall_barista'
  | 'plush_round'
  | 'broad_baker'
  | 'slim_commuter'
  | 'pear_cozy'
  | 'compact_sprite'
  | 'big_head_chibi'
  | 'athletic_roaster'
  | 'toddler_bean'
  | 'kid_sprout'
  | 'cozy_elder'
  | 'grandparent_stout';

export type VectorPatternId =
  | 'felted_wool'
  | 'flat_matte'
  | 'ribbed_knit'
  | 'striped_cotton'
  | 'woven_canvas';

export type GarmentStyleId =
  | 'none'
  | 'knit_sweater'
  | 'cafe_shirt'
  | 'cardigan'
  | 'hoodie'
  | 'turtleneck'
  | 'vest_layer'
  | 'sweater_vest'
  | 'pinafore_dress'
  | 'pleated_skirt_top'
  | 'sailor_collar'
  | 'henley_top'
  | 'bomber_jacket'
  | 'denim_jacket'
  | 'trench_coat'
  | 'kimono_wrap'
  | 'flannel_shirt'
  | 'polo_shirt'
  | 'fleece_pullover'
  | 'cable_knit_pullover'
  | 'peacoat_double'
  | 'hooded_poncho'
  | 'cropped_bolero'
  | 'overalls_denim'
  | 'peter_pan_blouse'
  | 'varsity_jacket'
  | 'shawl_cardigan'
  | 'tunic_belted'
  | 'parka_fur_trim'
  | 'baby_romper'
  | 'sailor_dress'
  | 'school_blazer'
  | 'letterman_sweater'
  | 'retro_tracksuit'
  | 'puffer_coat'
  | 'grandpa_cardigan_argyle'
  | 'floral_house_dress'
  | 'linen_button_tunic'
  | 'kurta_tunic'
  | 'hanbok_jeogori'
  | 'poncho_striped_vintage'
  | 'suspenders_trousers'
  | 'evening_tux_vest';

export type OuterwearStyleId =
  | 'none'
  | 'open_cardigan'
  | 'denim_vest'
  | 'puffer_gilet'
  | 'knit_shawl'
  | 'tweed_vest'
  | 'cozy_cape'
  | 'faux_fur_stole'
  | 'haori_open'
  | 'trench_lapel'
  | 'varsity_shrug'
  | 'quilted_gilet'
  | 'hooded_capelet';

export type NeckwearStyleId =
  | 'none'
  | 'ribbed_scarf_ring'
  | 'satin_bowtie'
  | 'classic_necktie'
  | 'pearl_choker'
  | 'lace_doily_collar'
  | 'sailor_kerchief'
  | 'ruffled_jabot'
  | 'locket_pendant'
  | 'chunky_snood'
  | 'knit_cowl'
  | 'vintage_ascot'
  | 'id_badge_cord'
  | 'ribbon_tie_neck'
  | 'drool_bib_baby';

export type WaistBeltStyleId =
  | 'none'
  | 'leather_buckle'
  | 'braided_rope_sash'
  | 'obi_sash'
  | 'waist_pouch'
  | 'clip_suspenders'
  | 'craft_belt'
  | 'charm_chain_belt'
  | 'velvet_ribbon_sash'
  | 'gingham_waist_tie'
  | 'studded_belt'
  | 'back_bow_sash'
  | 'pearl_waist_chain';

export type ApronStyleId =
  | 'none'
  | 'bib_apron'
  | 'waist_apron'
  | 'half_bistro_apron'
  | 'crossback_pinafore'
  | 'baker_smock'
  | 'leather_work_apron'
  | 'frill_cafe_apron'
  | 'pocket_utility_apron'
  | 'double_strap_barista'
  | 'short_server_apron'
  | 'ruffle_pinafore'
  | 'tiered_patisserie'
  | 'japanese_h_back'
  | 'butcher_stripe_apron'
  | 'floral_garden_apron'
  | 'waxed_roaster_apron'
  | 'tuxedo_sommelier'
  | 'split_leg_potter'
  | 'kids_paint_smock'
  | 'craft_pocket_pouch'
  | 'grandma_floral_pinafore'
  | 'cobbler_leather_half'
  | 'tea_host_ruffle'
  | 'vintage_soda_jerk';

export type ScarfOrBagStyleId =
  | 'none'
  | 'knit_scarf'
  | 'crossbody_satchel'
  | 'chunky_infinity_scarf'
  | 'ribbon_bow_tie'
  | 'neckerchief'
  | 'lanyard_badge'
  | 'tote_bag'
  | 'mini_backpack'
  | 'messenger_bag'
  | 'camera_strap'
  | 'collar_bell_charm'
  | 'suspenders'
  | 'knotted_ascot'
  | 'pearl_necklace'
  | 'bandana_bib'
  | 'drawstring_pack'
  | 'wicker_basket_strap'
  | 'crossbody_heart_bag'
  | 'tool_holster_belt'
  | 'capelet_shoulder'
  | 'plush_boa'
  | 'guitar_strap_pack'
  | 'kids_animal_backpack'
  | 'school_randoseru'
  | 'vintage_briefcase'
  | 'grocery_string_bag'
  | 'fanny_pack_cross'
  | 'knitting_yarn_tote'
  | 'grandpa_pocket_chain'
  | 'baby_sling_wrap';

export type HairBackStyleId =
  | 'none'
  | 'soft_bob'
  | 'long_curtain'
  | 'low_buns'
  | 'fluffy_puff'
  | 'ponytail_high'
  | 'ponytail_low'
  | 'braid_single'
  | 'braids_twin'
  | 'wavy_shoulder'
  | 'curly_cloud'
  | 'wolf_cut'
  | 'chignon_bun'
  | 'half_up_ribbon'
  | 'short_crop'
  | 'pigtails_high'
  | 'pigtails_low'
  | 'dutch_crown_braid'
  | 'bubble_ponytail'
  | 'space_buns_high'
  | 'long_wavy_mermaid'
  | 'bob_flipped_out'
  | 'mullet_shag'
  | 'ribbon_low_tail'
  | 'drill_curls'
  | 'elder_silver_bun'
  | 'toddler_whisps'
  | 'balding_fringe'
  | 'classic_mullet'
  | 'afro_puff_big'
  | 'locs_shoulder'
  | 'cornrows_back'
  | 'dread_bun'
  | 'french_twist'
  | 'tucked_nape_roll';

export type HairFrontStyleId =
  | 'none'
  | 'swoop_bangs'
  | 'parted_fringe'
  | 'tuft_curl'
  | 'neat_bangs'
  | 'side_swept_long'
  | 'curtain_bangs'
  | 'wispy_blunt'
  | 'baby_bangs'
  | 'swept_back'
  | 'middle_part_wave'
  | 'curly_fringe'
  | 'ahoge_twin'
  | 'spiky_tuft'
  | 'asym_emo'
  | 'hime_sidelocks'
  | 'braided_front_band'
  | 'heart_part_bangs'
  | 'pompadour_puff'
  | 'feathered_swoop'
  | 'split_horn_tufts'
  | 'pin_clipped_bangs'
  | 'long_eye_veil'
  | 'wavy_side_part'
  | 'slick_side_comb'
  | 'balding_tuft'
  | 'silver_wave_sweep'
  | 'toddler_curl'
  | 'thick_quiff'
  | 'coiled_bangs'
  | 'dread_fringe'
  | 'braid_side_drop'
  | 'soft_receding_part';

export type HairSideStyleId =
  | 'none'
  | 'cheek_wisps'
  | 'hime_drops'
  | 'ringlet_curls'
  | 'braid_drops'
  | 'ribbon_locks'
  | 'feathered_tuck'
  | 'bob_huggers'
  | 'long_tendrils'
  | 'flared_flicks'
  | 'double_twists';

export type HairExtensionStyleId =
  | 'none'
  | 'ahoge_sprout'
  | 'curly_cowlick'
  | 'top_knot_bun'
  | 'twin_mini_buns'
  | 'high_side_tail'
  | 'braid_crown_halo'
  | 'twin_micro_tails'
  | 'volume_crest'
  | 'ribbon_loop_puff'
  | 'cat_tuft_horns';

export type HairAccessoryStyleId =
  | 'none'
  | 'pearl_pins'
  | 'gold_barrettes'
  | 'velvet_bow'
  | 'daisy_clip'
  | 'star_pin'
  | 'crescent_clip'
  | 'cherry_clip'
  | 'mushroom_pin'
  | 'heart_clip'
  | 'claw_clip'
  | 'ribbon_tails';

export type FaceStyleId =
  | 'none'
  | 'cozy_smile'
  | 'happy_beam'
  | 'calm_focus'
  | 'sleepy_rest'
  | 'wink_cheer'
  | 'sip_o'
  | 'blush_shy'
  | 'surprised_dot'
  | 'cat_smile'
  | 'grin_open'
  | 'focused_brows'
  | 'content_hum'
  | 'sparkle_eyes'
  | 'pout_cute'
  | 'cheeky_tongue'
  | 'sleepy_yawn'
  | 'starstruck_awe'
  | 'smug_grin'
  | 'worried_sweat'
  | 'blissful_sip'
  | 'determined_spark'
  | 'heart_eyes'
  | 'whistle_tune'
  | 'dizzy_swirl';

export type EyewearStyleId =
  | 'none'
  | 'round_glasses'
  | 'half_rim'
  | 'tea_shades'
  | 'square_specs'
  | 'cat_eye_frames'
  | 'oval_wire'
  | 'monocle_brass'
  | 'sunglasses_wayfarer'
  | 'heart_frames'
  | 'reading_low'
  | 'aviator_wire'
  | 'star_shades'
  | 'hex_geometric'
  | 'browline_club'
  | 'goggles_brass'
  | 'sleep_mask_raised'
  | 'rimless_oval'
  | 'visor_tinted'
  | 'kids_round_elastic'
  | 'thick_hipster_frames'
  | 'retro_90s_ovals'
  | 'grandma_chain_specs'
  | 'bifocal_wire'
  | 'sports_wrap_shades'
  | 'safety_craft_goggles'
  | 'heart_tint_pastel';

export type FacialHairStyleId =
  | 'none'
  | 'mustache_classic'
  | 'mustache_handlebar'
  | 'mustache_walrus'
  | 'stubble_soft'
  | 'goatee_neat'
  | 'soul_patch'
  | 'beard_short'
  | 'beard_full_cozy'
  | 'beard_elder_long'
  | 'mutton_chops'
  | 'sideburns_retro'
  | 'vandyke_beard';

export type FaceDetailStyleId =
  | 'none'
  | 'freckles_bridge'
  | 'dimples_sweet'
  | 'rosy_apples'
  | 'laugh_lines'
  | 'beauty_mark'
  | 'cheek_bandaid'
  | 'nose_blush'
  | 'bindi_dot'
  | 'whisker_lines'
  | 'star_sticker'
  | 'flour_smudge'
  | 'cocoa_freckles';

export type HatStyleId =
  | 'none'
  | 'pom_beanie'
  | 'newsboy_cap'
  | 'cozy_beret'
  | 'barista_visor'
  | 'bucket_hat'
  | 'chef_toque'
  | 'witch_brim'
  | 'straw_boater'
  | 'bowler_hat'
  | 'baseball_cap'
  | 'headband_ribbon'
  | 'ear_muffs'
  | 'flower_crown'
  | 'bandana_knot'
  | 'cat_ears_knit'
  | 'sailor_cap'
  | 'fedora_felt'
  | 'tam_o_shanter'
  | 'cloche_bell'
  | 'sun_hat_wide'
  | 'crown_mini'
  | 'sprout_leaf'
  | 'bunny_ears_knit'
  | 'bear_ears_hood'
  | 'newsboy_plaid_cap'
  | 'baker_bandana'
  | 'sun_bonnet_baby'
  | 'propeller_cap'
  | 'school_cap_vintage'
  | 'graduation_cap'
  | 'flat_driving_cap'
  | 'newsboy_elder'
  | 'turban_wrapped'
  | 'hijab_wrap'
  | 'knit_earflap_ushanka'
  | 'wide_straw_sunhat'
  | 'pilgrim_bonnet'
  | 'top_hat_mini'
  | 'pirate_tricorn'
  | 'party_cone_hat';

export type FootwearStyleId =
  | 'none'
  | 'cozy_slippers'
  | 'mary_janes'
  | 'penny_loafers'
  | 'canvas_sneakers'
  | 'lace_boots'
  | 'rain_boots'
  | 'wooden_clogs'
  | 'knit_socks'
  | 'oxford_brogues'
  | 'ballet_flats'
  | 'shearling_mules'
  | 'high_tops'
  | 'buckle_sandals'
  | 'striped_legwarmers'
  | 'work_boots'
  | 'moccasins'
  | 'baby_booties'
  | 'toddler_velcro_sneaks'
  | 'school_penny_shoes'
  | 'skater_slip_ons'
  | 'running_trainers'
  | 'hiking_boots'
  | 'chelsea_boots'
  | 'house_tartan_slippers'
  | 'velvet_dress_loafers'
  | 'orthopedic_comfort_shoes';

export type LegwearStyleId =
  | 'none'
  | 'striped_crew_socks'
  | 'ruffle_anklets'
  | 'argyle_socks'
  | 'ribbed_kneehighs'
  | 'cozy_slouch_warmers'
  | 'lace_trim_socks'
  | 'polkadot_tights'
  | 'elder_wool_socks'
  | 'solid_tights'
  | 'ankle_charm_bands';

export type WristwearStyleId =
  | 'none'
  | 'classic_wristwatch'
  | 'knit_mittens'
  | 'fingerless_gloves'
  | 'scrunchie_cuff'
  | 'beaded_bracelet'
  | 'woven_bangle'
  | 'leather_wrist_cuff'
  | 'smart_watch'
  | 'fur_hand_muff'
  | 'cotton_bandage_wrap';

export type PropStyleId =
  | 'none'
  | 'latte_mug'
  | 'cafe_tray'
  | 'notebook'
  | 'pastry_bag'
  | 'takeaway_cup'
  | 'espresso_shot'
  | 'matcha_bowl'
  | 'teapot_ceramic'
  | 'croissant_plate'
  | 'french_press'
  | 'milk_pitcher'
  | 'menu_board'
  | 'broom_whisk'
  | 'tote_bouquet'
  | 'open_book'
  | 'watering_can'
  | 'iced_latte'
  | 'cinnamon_roll'
  | 'cake_slice'
  | 'coffee_bag'
  | 'espresso_portafilter'
  | 'donut_glazed'
  | 'lantern_warm'
  | 'umbrella_folded'
  | 'baby_rattle'
  | 'teddy_plush'
  | 'wooden_spoon'
  | 'walking_cane'
  | 'knitting_needles'
  | 'rolled_newspaper'
  | 'smartphone'
  | 'vintage_radio'
  | 'bouquet_roses'
  | 'juice_box'
  | 'clipboard_order'
  | 'balloon_string';

export interface CapsuleProportionsConfig {
  /** Compact capsule height ratio (1.15H - 1.45H, default 1.30H) */
  capsuleHeight: number;
  /** Capsule horizontal girth multiplier (0.82 - 1.24, default 1.00) */
  capsuleWidth: number;
  /** Upper dome / head capsule ratio (0.85 - 1.15, default 1.00) */
  headScale: number;
  /** Soft lower-cheek roundness on the teardrop face (0.0 - 1.0, default 0.55) */
  cheekPlushness: number;
  /** Blends upper head dome smoothly into lower capsule body (-4 to +4, default 0) */
  neckSink: number;
  /** Solid felted nub arm length multiplier (0.75 - 1.30, default 1.00) */
  nubArmLength: number;
  /** Resting outward arm splay angle in degrees (-14 to +26, default 8) */
  armRestSplay: number;
  /** Zero-joint stub feet scale multiplier (0.75 - 1.30, default 1.00) */
  stubFeetScale: number;
  /** Horizontal foot stance width multiplier (0.75 - 1.30, default 1.00) */
  stanceWidth: number;
  /** Face feature parallax depth multiplier (0.0 - 2.0, default 1.00) */
  faceParallax: number;
}

export interface CapsulePoseConfig {
  /** Horizontal look-at parallax offset (-1.0 to +1.0, maps to ±20% face shift) */
  headLookX: number;
  /** Vertical look-at parallax offset (-1.0 to +1.0, maps to ±20% face shift) */
  headLookY: number;
  /** Subtle head/face tilt in degrees (-18 to +18) */
  headTilt: number;
  /** Capsule body waddle roll Z in degrees (-18 to +18) */
  bodyRoll: number;
  /** Capsule body forward/back lean pitch X in degrees (-18 to +18) */
  bodyPitch: number;
  /** Synced alternating/shared arm swing in degrees (-45 to +45) */
  armSwing: number;
  /** Synced arm forward reach / carry arc in degrees (-25 to +55) */
  armReach: number;
  /** Synced 2-joint elbow flexion angle in degrees (-90 to +135, positive bends forward) */
  armElbow: number;
}

export interface CapsulePhysicsConfig {
  springStiffness: number;
  springDamping: number;
  hairBounce: number;
  apronSway: number;
  /** Multiplier for procedural walk waddle roll (±12 deg base) */
  waddleTilt: number;
  /** Multiplier for procedural Y-hop & squash-stretch amplitude */
  hopBounce: number;
  propSocketX: number;
  propSocketY: number;
  propAutoLevel: boolean;
}

export interface CapsuleWardrobeConfig {
  bodyArchetype?: BodyArchetypeId;
  colorMedium: ColorMediumId;
  woolBaseHex: string;
  inkHex: string;
  inkWidth: number;
  feetTintHex: string;
  footwearStyle: FootwearStyleId;
  footwearHex: string;
  footwearPattern: VectorPatternId;
  legwearStyle?: LegwearStyleId;
  legwearHex?: string;
  wristwearStyle?: WristwearStyleId;
  wristwearHex?: string;
  garmentStyle: GarmentStyleId;
  garmentHex: string;
  garmentPattern: VectorPatternId;
  outerwearStyle?: OuterwearStyleId;
  outerwearHex?: string;
  outerwearPattern?: VectorPatternId;
  apronStyle: ApronStyleId;
  apronHex: string;
  apronPattern: VectorPatternId;
  neckwearStyle?: NeckwearStyleId;
  neckwearHex?: string;
  waistBeltStyle?: WaistBeltStyleId;
  waistBeltHex?: string;
  scarfOrBagStyle: ScarfOrBagStyleId;
  scarfOrBagHex: string;
  hairBackStyle: HairBackStyleId;
  hairFrontStyle: HairFrontStyleId;
  hairSideStyle?: HairSideStyleId;
  hairExtensionStyle?: HairExtensionStyleId;
  hairAccessoryStyle?: HairAccessoryStyleId;
  hairAccessoryHex?: string;
  hairHex: string;
  faceStyle: FaceStyleId;
  eyewearStyle: EyewearStyleId;
  eyewearHex: string;
  facialHairStyle?: FacialHairStyleId;
  facialHairHex?: string;
  faceDetailStyle?: FaceDetailStyleId;
  faceDetailHex?: string;
  hatStyle: HatStyleId;
  hatHex: string;
  hatPattern: VectorPatternId;
  mainPropStyle: PropStyleId;
  offHandPropStyle: PropStyleId;
}

export type ExpressionPresetId =
  | 'neutral_cozy'
  | 'joyful_beam'
  | 'soft_empathy'
  | 'curious_tilt'
  | 'quiet_awe'
  | 'skeptical_sideeye'
  | 'flustered_shy'
  | 'proud_smug'
  | 'bright_idea'
  | 'startled_gasp'
  | 'sleepy_drowsy'
  | 'heavy_sigh'
  | 'exhausted_melt'
  | 'determined_focus'
  | 'playful_wink'
  | 'pouty_grump'
  | 'starstruck_awe'
  | 'worried_nervous'
  | 'blissful_sip'
  | 'mischievous_cat'
  // Expanded curated moods
  | 'heart_flutter'
  | 'giggle_fit'
  | 'cozy_yawn'
  | 'bashful_peek'
  | 'eureka_spark'
  | 'whistle_stroll'
  | 'sly_schemer'
  | 'shocked_freeze'
  | 'overwhelmed_swirl'
  | 'dramatic_gloom'
  | 'fierce_bake'
  | 'pleading_eyes';

export type BodyExpressionPresetId =
  | 'relaxed_neutral'
  | 'cheerful_bounce'
  | 'proud_akimbo'
  | 'shy_hunch'
  | 'startled_recoil'
  | 'curious_lean'
  | 'cozy_slouch'
  | 'grumpy_stomp'
  | 'dramatic_swoop'
  | 'sleepy_droop'
  | 'focused_brace'
  | 'celebrate_cheer';

export type InferenceSmoothingMode = 'instant' | 'responsive' | 'natural' | 'cinematic';

export type ExpressionEyeShape =
  | 'neutral'
  | 'happy_arc'
  | 'soft_droop'
  | 'sparkle'
  | 'wide'
  | 'dizzy'
  | 'heart'
  | 'tight_squeeze'
  | 'side_glint'
  | 'teary_gloss';

export type ExpressionMouthShape =
  | 'curve'
  | 'cat'
  | 'wavy'
  | 'o_sip'
  | 'tongue'
  | 'flat'
  | 'beaming_d'
  | 'gritted'
  | 'whistle'
  | 'yawn';

export type ExpressionTellId =
  | 'none'
  | 'sweat_drop'
  | 'sparkle'
  | 'steam_puff'
  | 'sigh_cloud'
  | 'question_mark'
  | 'heart_pop'
  | 'anger_vein'
  | 'sleep_zzz'
  | 'music_note'
  | 'lightbulb'
  | 'exclamation'
  | 'flower_bloom'
  | 'gloom_lines';

export interface ExpressionConfig {
  /** Active preset id (or 'custom' once sculpted) */
  presetId: ExpressionPresetId | 'custom';
  /** Active body-expression posture preset id (or 'custom' once sculpted) */
  bodyPresetId?: BodyExpressionPresetId | 'custom';
  /** Master acting multiplier (0.0 = calm subtle, 1.0 = full expression, 1.35 = theatrical) */
  intensity: number;
  /** Toggle parametric live face renderer on top of capsule (false falls back to static wardrobe faceStyle) */
  liveFaceEnabled: boolean;
  /** Real-time expression inference smoothing profile (optional for legacy JSON compatibility) */
  inferenceMode?: InferenceSmoothingMode;
  // Facial nuance channels
  eyeOpenLeft: number; // 0 (closed) .. 1 (open) .. 1.35 (wide)
  eyeOpenRight: number;
  eyeSquint: number; // 0 .. 1 lower-lid cheek push
  eyeShape: ExpressionEyeShape;
  pupilScale: number; // 0.45 .. 1.45
  gazeX: number; // -1 .. +1 eye socket dart X
  gazeY: number; // -1 .. +1 eye socket dart Y
  browLeftHeight: number; // -1 .. +1
  browRightHeight: number; // -1 .. +1
  browLeftTilt: number; // -1 (worried outer drop) .. +1 (angry inner V)
  browRightTilt: number; // -1 .. +1
  browFurrow: number; // 0 .. 1 subtle inner glabella tension crease
  mouthCurve: number; // -1 (frown) .. +1 (smile)
  mouthOpen: number; // 0 .. 1
  mouthWidth: number; // 0.45 .. 1.35
  mouthSkew: number; // -1 .. +1 smirk asymmetry
  mouthPucker: number; // 0 .. 1 thoughtful lip purse / gentle pout
  mouthShape: ExpressionMouthShape;
  blushIntensity: number; // 0 .. 1.5
  cheekPuff: number; // -0.3 .. 1.0 Duchenne cheek lift / pout puff
  eyeMoisture: number; // 0 .. 1 emotional glisten / starry meniscus shimmer
  // Expressive body-language channels (eliminates rigid bean stiffness)
  spineBend: number; // -1 (back arch) .. +1 (forward lean/slump C-curve)
  chestPuff: number; // -1 (deflated/hunched) .. +1 (proud puffed ribcage)
  shoulderShrug: number; // -1 (slumped drop) .. +1 (tense/shy shrug up)
  shoulderTwist: number; // -1 .. +1 asymmetric contrapposto tilt
  armCurveNear: number; // -1 .. +1 plush elbow curvature
  armCurveFar: number; // -1 .. +1 plush elbow curvature
  headBob: number; // -1 (tucked into shoulders) .. +1 (craned up curiously)
  /** Expressive side-to-side body lean / tilt (-1 .. +1) */
  bodyTilt?: number;
  /** Expressive front/near shoulder arm lift (-1 tucked low .. +1 raised cheerfully/startled) */
  armRaiseNear?: number;
  /** Expressive back/far shoulder arm lift (-1 tucked low .. +1 raised cheerfully/startled) */
  armRaiseFar?: number;
  /** Expressive posture squash/stretch (-1 hunkered squash .. +1 tall perked stretch) */
  postureSquash?: number;
  // Micro-tells & autonomous organic life
  tellId: ExpressionTellId;
  shiverIntensity: number; // 0 .. 1 nervous/excited micro-tremor
  breathRate: number; // 0.5 .. 2.0
  breathDepth: number; // 0.3 .. 2.0
  autoBlink: boolean;
  eyeDart: boolean;
}

export interface EvaluatedExpressionFrame {
  liveFaceEnabled: boolean;
  eyeOpenLeft: number;
  eyeOpenRight: number;
  blinkWeight: number;
  eyeSquint: number;
  eyeShape: ExpressionEyeShape;
  pupilScale: number;
  gazeX: number;
  gazeY: number;
  browLeftHeight: number;
  browRightHeight: number;
  browLeftTilt: number;
  browRightTilt: number;
  browFurrow: number;
  mouthCurve: number;
  mouthOpen: number;
  mouthWidth: number;
  mouthSkew: number;
  mouthPucker: number;
  mouthShape: ExpressionMouthShape;
  blushIntensity: number;
  cheekPuff: number;
  eyeMoisture: number;
  spineBend: number;
  chestPuff: number;
  shoulderShrug: number;
  shoulderTwist: number;
  armCurveNear: number;
  armCurveFar: number;
  headBob: number;
  bodyTilt: number;
  armRaiseNear: number;
  armRaiseFar: number;
  postureSquash: number;
  breathSwell: number;
  shiverX: number;
  shiverY: number;
  tellId: ExpressionTellId;
  tellPhase: number;
}

export interface CapsuleRigPreset {
  rigVersion: 'style4-capsule-v1';
  id: string;
  label: string;
  subtitle: string;
  role: 'barista' | 'patron' | 'mannequin' | 'custom';
  isCustom?: boolean;
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
  expression?: ExpressionConfig;
}

export interface LayerManifestEntry {
  id: CapsuleLayerId;
  label: string;
  group: LayerGroupId;
  attachedNode: CapsuleNodeId;
  physicsHook: string;
  frontZ: number;
  backZ: number | null;
}

export interface SolvedCapsuleDepthResult {
  ordered: CapsuleLayerId[];
  culled: Set<CapsuleLayerId>;
  rankMap: Record<CapsuleLayerId, number | null>;
}

export interface NodeTransform2D {
  x: number;
  y: number;
  rotation: number; // radians
  scaleX: number;
  scaleY: number;
}

export interface LayerTransform2D {
  layerId: CapsuleLayerId;
  zIndex: number;
  visible: boolean;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface OrientationArrowVector {
  originX: number;
  originY: number;
  tipX: number;
  tipY: number;
  angleRad: number;
}

export interface CapsuleSpringChannel {
  value: number;
  velocity: number;
}

export interface CapsuleSpringRigState {
  hairLag: CapsuleSpringChannel;
  /** Secondary softer tip-follow-through spring trailing hairLag for organic whip & settle */
  hairTipLag?: CapsuleSpringChannel;
  apronLag: CapsuleSpringChannel;
  crownLag: CapsuleSpringChannel;
  hopTurn: CapsuleSpringChannel;
  initialized: boolean;
}

export interface CapsuleEvaluatedFrame {
  direction: Direction4;
  orientation: ViewOrientation;
  mirrorX: 1 | -1;
  animState: AnimPresetId;
  phase: number;
  isSitting: boolean;
  hopY: number;
  squashX: number;
  squashY: number;
  shadowScale: number;
  waddleRollRad: number;
  bodyPitchRad: number;
  faceParallaxX: number;
  faceParallaxY: number;
  hairLagRad: number;
  /** Secondary tip-follow-through lag angle (radians) trailing hairLagRad */
  hairTipLagRad?: number;
  apronLagRad: number;
  crownLagY: number;
  crownLagRad: number;
  farFootBobY: number;
  nearFootBobY: number;
  footForwardTuckX: number;
  /** Contiguous hip-to-foot bone rotation angles (radians) driving attached stubby feet */
  farLegBoneAngleRad: number;
  nearLegBoneAngleRad: number;
  /** Effective contiguous hip-to-foot bone length synced to Torso Core Y-spring */
  effectiveLegBoneLength: number;
  /** Exact Euclidean separation error between hip sockets and attached foot roots (guaranteed === 0) */
  legSeparationDistance: number;
  /** Curved spine C-bend (-1 back arch .. +1 forward curve) for organic plush torso */
  spineBend: number;
  /** Ribcage swell / puff from breathing & posture */
  chestPuff: number;
  /** Shoulder shrug vertical lift (-1 slumped .. +1 shrugged) */
  shoulderShrug: number;
  /** Asymmetric shoulder contrapposto tilt */
  shoulderTwist: number;
  /** Plush elbow bend on near arm (-1..+1) */
  armCurveNear: number;
  /** Plush elbow bend on far arm (-1..+1) */
  armCurveFar: number;
  /** Near forearm local bend angle relative to upper arm (radians; negative bends forward) */
  nearElbowBendRad: number;
  /** Far forearm local bend angle relative to upper arm (radians; negative bends forward) */
  farElbowBendRad: number;
  /** Evaluated live facial & tell state for L08 & diegetic emotes */
  expression: EvaluatedExpressionFrame;
  nodes: Record<CapsuleNodeId, NodeTransform2D>;
  layers: Record<CapsuleLayerId, LayerTransform2D>;
  drawOrder: CapsuleLayerId[];
  orientationArrow: OrientationArrowVector;
}

export interface CapturedPoseKeyframe {
  id: string;
  name: string;
  capturedAt: string;
  animPreset: AnimPresetId;
  pose: CapsulePoseConfig;
  expression?: ExpressionConfig;
}

export interface StudioUndoSnapshot {
  finish: MannequinFinishId;
  proportions: CapsuleProportionsConfig;
  wardrobe: CapsuleWardrobeConfig;
  physics: CapsulePhysicsConfig;
  pose: CapsulePoseConfig;
  expression?: ExpressionConfig;
}

export interface DragFeedbackInfo {
  nodeId: CapsuleNodeId;
  label: string;
  readout: string;
}

export interface StyleOptionDef<T extends string = string> {
  id: T;
  label: string;
  defaultColorHex?: string;
  defaultPattern?: VectorPatternId;
}

export type KeyframeEasing = 'step' | 'linear' | 'smooth' | 'easeIn' | 'easeOut';

export interface StopMotionPose {
  hopY: number;
  seatDropY: number;
  squashX: number;
  squashY: number;
  bodyRollDeg: number;
  bodyPitchDeg: number;
  headTiltDeg: number;
  headLookX: number;
  headLookY: number;
  nearArmDeg: number;
  farArmDeg: number;
  nearElbowDeg: number;
  farElbowDeg: number;
  nearFootBobY: number;
  farFootBobY: number;
  nearFootStrideX: number;
  farFootStrideX: number;
  nearFootPitchDeg: number;
  farFootPitchDeg: number;
  footForwardTuckX: number;
  propTiltDeg: number;
  isSitting: boolean;
  /** Optional expressive body & facial channels keyframed per stop-motion beat */
  expression?: ExpressionConfig;
}

export interface AnimationKeyframe {
  id: string;
  timeSec: number;
  label?: string;
  easing: KeyframeEasing;
  pose: StopMotionPose;
}

export interface AnimationClip {
  schemaVersion: 'style4-anim-v1';
  id: string;
  name: string;
  description?: string;
  durationSec: number;
  fps: number;
  loop: boolean;
  isBuiltIn?: boolean;
  keyframes: AnimationKeyframe[];
}

export interface AnimationSheetPayload {
  schemaVersion: 'style4-anim-v1';
  exportedFrom: string;
  clips: AnimationClip[];
}

export type PuppetShaderMode =
  | 'ligne_claire'
  | 'storybook_toon'
  | 'studio_pbr'
  | 'gouache_phong'
  | 'clay_matte';

export type PuppetToneMappingMode = 'aces' | 'reinhard' | 'none';

export type PuppetLightingPresetId =
  | 'golden_hour'
  | 'morning_cafe'
  | 'midday_sun'
  | 'twilight_candle'
  | 'studio_neutral';

/**
 * Rendering target context:
 * - 'portrait_ui': 2D Studio inspection / character card (Sticker Border permitted when enabled).
 * - 'world_3d': 3D Diorama turntable & transparent game-world sprite/SVG exports (Sticker Border auto-disabled).
 */
export type PuppetRenderContext = 'portrait_ui' | 'world_3d';

/**
 * Structurally compatible with StudioLightingShaderConfig so the 18 flat puppetEngine
 * runtime files remain 100% self-contained without importing from src/shell.
 */
export interface PuppetStudioLightingConfig {
  presetId: PuppetLightingPresetId;
  shaderMode: PuppetShaderMode;
  toneMapping: PuppetToneMappingMode;
  exposure: number;
  keyAzimuthDeg: number;
  keyElevationDeg: number;
  keyIntensity: number;
  ambientIntensity: number;
  rimIntensity: number;
  warmLampIntensity: number;
  toonBands: number;
  roughnessScale: number;
  rimScale: number;
  showInkLines: boolean;
  shadowsEnabled: boolean;
}

export interface PuppetLightingPassResult {
  shaderMode: PuppetShaderMode;
  presetId: PuppetLightingPresetId;
  /** True when micro-noise surface textures (felt, canvas, chalk, wash, oil) must flatten to crisp matte fills */
  flattenMicroNoise: boolean;
  /** True when specular glints and soft felt halos should be suppressed */
  suppressSpecularAndHalo: boolean;
  /** True when rendering neutral clay sculpture audit finish */
  isClayMatte: boolean;
  /** Effective outer contour ink hex (unified to #2B1B17 espresso in Ligne Claire) */
  inkHexOverride: string | null;
  /** Normalized 2D key-light vector in puppet-local space (+X right, -Y up) */
  sunDirX: number;
  sunDirY: number;
  /** Grounded directional drop shadow offset in puppet-local units */
  shadowOffsetX: number;
  shadowOffsetY: number;
  /** Grounded directional drop shadow stretch scale along cast axis */
  shadowStretchX: number;
  shadowAlpha: number;
  /** Sunlit directional rim highlight tint and opacity */
  rimHex: string;
  rimAlpha: number;
  /** Opposite-side soft cel/tonal inner shadow tint and opacity */
  shadeHex: string;
  shadeAlpha: number;
  /** Ambient lighting rig wash tint and opacity */
  ambientHex: string;
  ambientAlpha: number;
  /** Exposure brightness multiplier clamped safely */
  exposureGain: number;
  /** Stepped cel band count (2..5) synced with Buildings & Props ToonMaterial */
  toonBands: number;
  /** Surface roughness multiplier (0.35..1.6) synced with PBR/Gouache modes */
  roughnessScale: number;
  /** Rim highlight intensity multiplier (0..2.0) */
  rimScale: number;
  /** Warm sconce/hearth bounce intensity matching room lamps */
  warmLampIntensity: number;
  /** Whether outlines should be drawn */
  showInkLines: boolean;
}


