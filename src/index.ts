import { describeSANMove, parseSAN } from './models/notations'
import { createButton, createText } from './components'
import { startKeyStream } from './functions'

function main() {
  const body = document.querySelector('body')
  const divElement = document.createElement('div')

  // Label where keys are accumulated
  const keyLabel = createText('key-stream-label', '')
  keyLabel.style.display = 'block'
  keyLabel.style.margin = '8px 0'

  // Label where parsed SAN description is printed
  const parsedLabel = createText('san-description', '')
  parsedLabel.style.display = 'block'
  parsedLabel.style.margin = '8px 0'
  parsedLabel.style.color = '#444'

  divElement.appendChild(keyLabel)
  divElement.appendChild(parsedLabel)
  divElement.setAttribute('id', 'contents')
  if (body) {
    body.appendChild(divElement)
  }

  // Start streaming keys to the label
  startKeyStream(keyLabel, {
    accumulate: true,     // set to true to keep appending
    displayCode: false,    // set to true to use e.code instead of e.key
    maxChars: 200
  })
  
  // Observe changes to the keyLabel and attempt to parse the accumulated SAN
  const observer = new MutationObserver(() => {
    const san = (keyLabel.textContent || '').trim()
    if (!san) {
      parsedLabel.textContent = ''
      return
    }
    try {
      // Default parse context: white to move, move number 1
      const move = parseSAN(san, 'w', 1)
      parsedLabel.textContent = describeSANMove(move)
    } catch {
      // If not a valid SAN yet, clear the description
      parsedLabel.textContent = ''
    }
  })
  observer.observe(keyLabel, { childList: true, characterData: true, subtree: true })
}

main()