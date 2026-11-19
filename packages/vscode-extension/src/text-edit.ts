export interface TextChange {
  /** UTF-16 offset in the current document text. */
  start: number
  /** UTF-16 offset in the current document text. */
  end: number
  newText: string
}

const isHighSurrogate = (code: number): boolean => code >= 0xd800 && code <= 0xdbff
const isLowSurrogate = (code: number): boolean => code >= 0xdc00 && code <= 0xdfff

/**
 * Turn two documents into the smallest single replacement that keeps every untouched
 * byte. Used so a Story edit is one undoable WorkspaceEdit instead of a whole-file rewrite.
 */
export function minimalTextEdit(before: string, after: string): TextChange | null {
  if (before === after) return null
  const limit = Math.min(before.length, after.length)
  let start = 0
  while (start < limit && before[start] === after[start]) start += 1
  // Do not cut a surrogate pair in half; offsets are passed to VS Code positions.
  if (start > 0 && start < before.length && isHighSurrogate(before.charCodeAt(start - 1)) && isLowSurrogate(before.charCodeAt(start))) start -= 1
  let beforeEnd = before.length
  let afterEnd = after.length
  while (beforeEnd > start && afterEnd > start && before[beforeEnd - 1] === after[afterEnd - 1]) {
    beforeEnd -= 1
    afterEnd -= 1
  }
  if (beforeEnd > start && afterEnd > start && isHighSurrogate(before.charCodeAt(beforeEnd - 1)) && isLowSurrogate(before.charCodeAt(beforeEnd))) {
    beforeEnd += 1
    afterEnd += 1
  }
  return { start, end: beforeEnd, newText: after.slice(start, afterEnd) }
}

/** Offsets of the frontmatter block, or null when the file has no leading frontmatter. */
export function frontmatterRange(text: string): { start: number; end: number } | null {
  const match = /^\uFEFF?---[ \t]*(?:\r?\n)([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(text)
  if (!match || match.index !== 0) return null
  return { start: 0, end: match[0].length }
}

/** Locate `- id: x` inside the frontmatter so diagnostics can underline the right line. */
export function findIdLine(text: string, id: string): number | null {
  const block = frontmatterRange(text)
  if (!block) return null
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`^\\s*-?\\s*id:\\s*["']?${escaped}["']?\\s*$`)
  const lines = text.slice(0, block.end).split(/\r?\n/)
  const index = lines.findIndex(line => pattern.test(line))
  return index === -1 ? null : index
}
