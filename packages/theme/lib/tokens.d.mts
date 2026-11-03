import type { DesignTokens } from '../interface/tokens'

export function kitVars(tokens: DesignTokens): Record<`--kit-${string}`, string>
export function contrast(hexA: string, hexB: string): number
export function tokenIssues(value: unknown): string[]
export function assertTokens<T extends DesignTokens>(value: T, label?: string): T
