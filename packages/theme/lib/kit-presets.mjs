// Theme-level presets, independent of each slide's structural variant.
export const kitPresets = Object.freeze(['classic', 'minimal', 'tech', 'bold'])
export function isKitPreset(value) {
  return kitPresets.includes(value)
}
export function normalizeKitPreset(value) {
  return isKitPreset(value) ? value : 'classic'
}
