import { getChessComBoardSnapshot } from './models/boardConfig'
import { validateRuleAgainstBoard } from './models/boardRules'
import { Piece, type SANMove, type Square } from './models/notations'

export interface ChessComMoveExecutionResult {
  success: boolean
  from?: Square
  to?: Square
  reason?: string
}

type Coord = {
  x: number
  y: number
}

const FILES = 'abcdefgh'

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })

const squareToClass = (square: Square): string => {
  const file = FILES.indexOf(square[0]) + 1
  const rank = parseInt(square[1], 10)
  return `square-${file}${rank}`
}

const pieceToFen = (piece: Piece, color: 'w' | 'b'): string => {
  const base =
    piece === Piece.King
      ? 'K'
      : piece === Piece.Queen
        ? 'Q'
        : piece === Piece.Rook
          ? 'R'
          : piece === Piece.Bishop
            ? 'B'
            : piece === Piece.Knight
              ? 'N'
              : 'P'
  return color === 'w' ? base : base.toLowerCase()
}

const fenToChessComClass = (fen: string): string => {
  const isWhite = fen === fen.toUpperCase()
  const piece = fen.toLowerCase()
  return `${isWhite ? 'w' : 'b'}${piece}`
}

const dispatchPointer = (
  target: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  coord: Coord,
  buttons: number
): void => {
  if (typeof window.PointerEvent === 'undefined') {
    return
  }

  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    pointerId: 1,
    pointerType: 'mouse',
    isPrimary: true,
    buttons,
    button: 0,
    clientX: coord.x,
    clientY: coord.y,
  })

  target.dispatchEvent(event)
}

const dispatchMouse = (
  target: EventTarget,
  type: 'mousedown' | 'mousemove' | 'mouseup' | 'click',
  coord: Coord,
  buttons: number
): void => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    buttons,
    button: 0,
    clientX: coord.x,
    clientY: coord.y,
  })

  target.dispatchEvent(event)
}

const getBoardElement = (): HTMLElement | null => {
  return (
    document.querySelector<HTMLElement>('.board') ||
    document.querySelector<HTMLElement>('[class*="board"]') ||
    null
  )
}

const squareToBoardCoord = (square: Square, boardElement: HTMLElement): Coord | null => {
  const fileIndex = FILES.indexOf(square[0])
  const rankIndex = parseInt(square[1], 10) - 1
  if (fileIndex < 0 || rankIndex < 0 || rankIndex > 7) {
    return null
  }

  const rect = boardElement.getBoundingClientRect()
  const boardSize = Math.min(rect.width, rect.height)
  if (boardSize <= 0) {
    return null
  }

  const squareSize = boardSize / 8
  const isFlipped =
    boardElement.classList.contains('flipped') ||
    boardElement.closest('.flipped') !== null ||
    document.querySelector('.board.flipped') !== null

  const col = isFlipped ? 7 - fileIndex : fileIndex
  const row = isFlipped ? rankIndex : 7 - rankIndex

  return {
    x: rect.left + col * squareSize + squareSize / 2,
    y: rect.top + row * squareSize + squareSize / 2,
  }
}

const getPieceElementOnSquare = (
  square: Square,
  expectedPieceClass: string | null
): HTMLElement | null => {
  const squareClass = squareToClass(square)
  if (expectedPieceClass) {
    const exact = document.querySelector<HTMLElement>(
      `.piece.${expectedPieceClass}.${squareClass}`
    )
    if (exact) {
      return exact
    }
  }

  return document.querySelector<HTMLElement>(`.piece.${squareClass}`)
}

const verifyMoveApplied = (
  from: Square,
  to: Square,
  color: 'w' | 'b',
  promotion?: Piece
): boolean => {
  const after = getChessComBoardSnapshot()
  if (!after) {
    return false
  }

  const movedTo = after.piecesBySquare[to]
  const sourceNow = after.piecesBySquare[from]

  if (!movedTo || sourceNow) {
    return false
  }

  if (!promotion) {
    return color === 'w' ? movedTo === movedTo.toUpperCase() : movedTo === movedTo.toLowerCase()
  }

  const expected = pieceToFen(promotion, color)
  return movedTo.toLowerCase() === expected.toLowerCase()
}

const trySelectPromotion = async (color: 'w' | 'b', promotion: Piece): Promise<void> => {
  if (promotion === Piece.Pawn || promotion === Piece.King) {
    return
  }

  await wait(80)

  const promotionClass = fenToChessComClass(pieceToFen(promotion, color))
  const promotionSelectors = [
    `.promotion-piece.${promotionClass}`,
    `.promotion-window .${promotionClass}`,
    `[class*="promotion"] .${promotionClass}`,
  ]

  for (const selector of promotionSelectors) {
    const node = document.querySelector<HTMLElement>(selector)
    if (node) {
      node.click()
      return
    }
  }

  const allPromotionNodes = Array.from(
    document.querySelectorAll<HTMLElement>('[class*="promotion"] *')
  )
  const fallback = allPromotionNodes.find((node) =>
    Array.from(node.classList).includes(promotionClass)
  )

  if (fallback) {
    fallback.click()
  }
}

const performDragAndDrop = (pieceNode: HTMLElement, from: Coord, to: Coord): void => {
  dispatchPointer(pieceNode, 'pointerdown', from, 1)
  dispatchMouse(pieceNode, 'mousedown', from, 1)
  dispatchPointer(document, 'pointermove', { x: from.x + 2, y: from.y + 2 }, 1)
  dispatchMouse(document, 'mousemove', { x: from.x + 2, y: from.y + 2 }, 1)
  dispatchPointer(document, 'pointermove', to, 1)
  dispatchMouse(document, 'mousemove', to, 1)
  dispatchPointer(document, 'pointerup', to, 0)
  dispatchMouse(document, 'mouseup', to, 0)
}

const performClickMove = (pieceNode: HTMLElement, targetCoord: Coord): void => {
  pieceNode.click()
  dispatchMouse(document, 'click', targetCoord, 0)
}

const getCastleDestination = (move: SANMove): Square | null => {
  if (move.kind !== 'castle') {
    return null
  }

  if (move.color === 'w') {
    return move.side === 'king' ? 'g1' : 'c1'
  }

  return move.side === 'king' ? 'g8' : 'c8'
}

const resolveSourceSquare = (move: SANMove): { from: Square; to: Square } | null => {
  const board = getChessComBoardSnapshot()
  if (!board) {
    return null
  }

  if (move.kind === 'castle') {
    const from = move.color === 'w' ? 'e1' : 'e8'
    const to = getCastleDestination(move)
    if (!to) {
      return null
    }
    return { from, to }
  }

  const result = validateRuleAgainstBoard(board, move)
  if (result.invalid || !result.candidates || result.candidates.length === 0) {
    return null
  }

  if (result.candidates.length !== 1) {
    return null
  }

  return {
    from: result.candidates[0],
    to: move.to,
  }
}

export const executeParsedMoveOnChessCom = async (
  move: SANMove
): Promise<ChessComMoveExecutionResult> => {
  const resolved = resolveSourceSquare(move)
  if (!resolved) {
    return {
      success: false,
      reason: 'Could not resolve a unique source square for the move on current board',
    }
  }

  const boardElement = getBoardElement()
  if (!boardElement) {
    return {
      success: false,
      reason: 'Chess.com board element not found',
    }
  }

  const expectedPieceClass =
    move.kind === 'normal' ? fenToChessComClass(pieceToFen(move.piece, move.color)) : null

  const pieceNode = getPieceElementOnSquare(resolved.from, expectedPieceClass)
  if (!pieceNode) {
    return {
      success: false,
      from: resolved.from,
      to: resolved.to,
      reason: `Piece DOM node not found on ${resolved.from}`,
    }
  }

  const fromCoord = squareToBoardCoord(resolved.from, boardElement)
  const toCoord = squareToBoardCoord(resolved.to, boardElement)
  if (!fromCoord || !toCoord) {
    return {
      success: false,
      from: resolved.from,
      to: resolved.to,
      reason: 'Failed to map squares to board coordinates',
    }
  }

  performDragAndDrop(pieceNode, fromCoord, toCoord)
  await wait(120)

  if (
    move.kind === 'normal' &&
    move.promotion &&
    move.promotion !== Piece.King
  ) {
    await trySelectPromotion(move.color, move.promotion)
    await wait(120)
  }

  const isAppliedAfterDrag = verifyMoveApplied(
    resolved.from,
    resolved.to,
    move.color,
    move.kind === 'normal' ? move.promotion : undefined
  )

  if (!isAppliedAfterDrag) {
    performClickMove(pieceNode, toCoord)
    await wait(120)
  }

  const success = verifyMoveApplied(
    resolved.from,
    resolved.to,
    move.color,
    move.kind === 'normal' ? move.promotion : undefined
  )

  return {
    success,
    from: resolved.from,
    to: resolved.to,
    reason: success ? undefined : 'Move interaction completed but board state did not update as expected',
  }
}