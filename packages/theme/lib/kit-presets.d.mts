export type KitPreset = 'classic' | 'minimal' | 'tech' | 'bold'
export const kitPresets: readonly KitPreset[]
export function isKitPreset(value: unknown, layoutSystem?: unknown): value is string
export function normalizeKitPreset(value: unknown, layoutSystem?: unknown): string
