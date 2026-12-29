"use strict";
// Creator settings. Edit these defaults and redeploy to update the game.
const matchDefaults=Object.freeze({
  passAssist:1, // 0 = manual, 1 = full assistance
  daytime:1 // 0 = afternoon, 1 = sunset, 2 = night
});
const features=Object.freeze({
  23: true, // Inertialization
  24: true, // Stride warping
  25: true, // Lean and banking
  26: true, // Run-up planning
  27: true, // Look-at IK
  28: true, // Secondary motion
  29: true, // Wall behaviour
  30: true, // Active ragdoll
  41: true, // Separate touches
  42: true, // First touch
  43: true, // Momentum turns
  44: true, // Shielding
  45: true, // Slide tackles
  46: true, // Smooth switching
  47: true, // Bigger pitch
  48: true, // Match restarts
  49: true, // Fouls & penalties
  50: true, // Offside
  51: true, // Posts & crossbar
  52: true, // Relaxed pace
  53: true, // Ball roll
  54: true, // Step-over
  55: true, // Drag back
  56: true, // Flick up
  57: true, // Pass assistance
  58: true, // Power passing
  59: true, // Lead passes
  60: true, // Body orientation
  61: true, // Smart runs
  62: true, // Timed standing tackle
  63: true, // Slide momentum
  64: true, // Jockeying
  65: true, // Contact & cards
  66: true, // Stumbles & falls
  67: true, // Body feint
  68: true, // Roulette
  69: true, // Elastico
  70: true, // Feints & cancels
  71: true, // Defender reactions
  72: true, // Skill timing risk
  73: true, // Player attributes
  74: true, // Input buffering
  75: true, // Stamina & pressure
  76: true, // PBR materials
  77: true, // HDR sky lighting
  78: true, // Cascaded soft shadows
  79: true, // Ambient occlusion
  80: true, // Wet reflections
  81: true, // Sun shafts
  82: true, // Bloom & lens flare
  83: true, // Filmic colour
  84: true, // Pitch wear
  85: true, // Turf interaction
  86: true, // Chalked grass
  87: false, // Animated crowd
  88: false, // Stadium details
  89: false, // Sideline staff
  90: true, // Living sky
  91: true, // Replay depth of field
  'Mouse': true, // Mouse controls
});
