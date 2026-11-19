import type { WebviewMessage } from '../../shared/protocol'

interface VsCodeApi {
  postMessage(message: WebviewMessage): void
  getState<T>(): T | undefined
  setState<T>(state: T): void
}

declare function acquireVsCodeApi(): VsCodeApi

export interface UiState {
  selectedId?: string
  collapsed?: string[]
}

let api: VsCodeApi | undefined

/** Minimal wrapper around the host-provided API; no globals are added to the DOM. */
export function vscodeApi(): VsCodeApi {
  if (!api) api = acquireVsCodeApi()
  return api
}
