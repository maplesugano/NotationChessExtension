import { describeSANMove, parseSAN } from './models/notations'
import { createText } from './components'
import { startKeyStream } from './functions'
import { getChessComBoardSnapshot } from './models/boardConfig'
import { validateRuleAgainstBoard } from './models/boardRules'
import { executeParsedMoveOnChessCom } from './chessComMoveExecutor'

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

  const validityLabel = createText('san-validity', '')
  validityLabel.style.display = 'block'
  validityLabel.style.margin = '8px 0'
  validityLabel.style.fontWeight = '600'

  divElement.appendChild(keyLabel)
  divElement.appendChild(parsedLabel)
  divElement.appendChild(validityLabel)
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

  const resetInput = () => {
    keyLabel.textContent = ''
  }

  window.addEventListener('keydown', async (event) => {
    if (event.key !== 'Enter') {
      return
    }

    const san = (keyLabel.textContent || '').trim()
    if (!san) {
      validityLabel.textContent = 'No move entered'
      validityLabel.style.color = '#b00020'
      resetInput()
      return
    }

    const boardSnapshot = getChessComBoardSnapshot()

    if (!boardSnapshot) {
      validityLabel.textContent = 'Cannot validate: chess.com board state not found'
      validityLabel.style.color = '#b00020'
      resetInput()
      return
    }

    try {
      // Default parse context: white to move, move number 1
      const move = parseSAN(san, 'w', 1)
      const result = validateRuleAgainstBoard(boardSnapshot, move)

      if (result.invalid) {
        validityLabel.textContent = `Invalid move: ${result.reason || 'rule does not match board'}`
        validityLabel.style.color = '#b00020'
        console.log('Invalid move details:', { san, result, board: boardSnapshot })
        resetInput()
        return
      }

      const execution = await executeParsedMoveOnChessCom(move)

      if (!execution.success) {
        validityLabel.textContent = `Valid SAN, but move execution failed: ${execution.reason || 'unknown reason'}`
        validityLabel.style.color = '#b00020'
        console.log('Move execution failed:', { san, execution, result, board: boardSnapshot })
        resetInput()
        return
      }

      validityLabel.textContent = `Moved ${execution.from} -> ${execution.to}`
      validityLabel.style.color = '#0a7f2e'
      console.log('Move executed:', { san, execution, result, board: boardSnapshot })
      resetInput()
    } catch {
      validityLabel.textContent = 'Cannot validate: move is not valid SAN'
      validityLabel.style.color = '#b00020'
      resetInput()
    }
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