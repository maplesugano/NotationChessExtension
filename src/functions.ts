import { KeyStreamOptions } from "models/options";

export const startKeyStream = (
  labelElement: HTMLElement,
  options: KeyStreamOptions = {}
): (() => void) => {
  const { accumulate = false, displayCode = false, maxChars = 200 } = options

  const handler = (e: KeyboardEvent) => {
    const value = displayCode ? e.code : e.key

    // Enhanced behavior for accumulated typing: allow SAN chars, handle backspace/clear.
    if (accumulate && !displayCode) {
      // Allow only SAN-relevant characters when accumulating
      const allowedPattern = (labelElement.textContent || '').length === 0
        ? /^[KQRBNkqrbnabcdefghABCDEFGHOo0]$/
        : /^[KQRBNkqrbnabcdefghABCDEFGH12345678xX=+\#Oo0-]$/

      if (value === 'Backspace') {
        e.preventDefault()
        const prev = labelElement.textContent || ''
        labelElement.textContent = prev.slice(0, Math.max(0, prev.length - 1))
        return
      }
      if (value === 'Escape') {
        e.preventDefault()
        labelElement.textContent = ''
        return
      }
      if (value.length === 1 && allowedPattern.test(value)) {
        const prev = labelElement.textContent || ''
        const next = prev + value
        labelElement.textContent =
          next.length > maxChars ? next.slice(next.length - maxChars) : next
      }
      // Ignore other keys (Shift, Ctrl, etc.) during accumulation
      return
    }

    // Original behavior
    if (accumulate) {
      const next = (labelElement.textContent || '') + value
      labelElement.textContent =
        next.length > maxChars ? next.slice(next.length - maxChars) : next
    } else {
      labelElement.textContent = value
    }
  }

  window.addEventListener('keydown', handler)
  return () => window.removeEventListener('keydown', handler)
}