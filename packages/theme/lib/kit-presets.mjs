// Theme presets select visual designs; layoutSystem opts project designs into the Kit layout contract.
export const kitPresets = Object.freeze(['classic', 'minimal', 'tech', 'bold'])
export function isKitPreset(value, layoutSystem) {
  return typeof value === 'string' && (kitPresets.includes(value) || (layoutSystem === 'kit' && value.length > 0))
}
export function normalizeKitPreset(value, layoutSystem) {
  return isKitPreset(value, layoutSystem) ? value : 'classic'
}
