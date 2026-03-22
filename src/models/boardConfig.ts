export type ChessComBoardSnapshot = {
  piecesBySquare: Record<string, string>
  fenPlacement: string
  pieceCount: number
}

const toSquare = (fileNumber: number, rankNumber: number): string | null => {
  if (fileNumber < 1 || fileNumber > 8 || rankNumber < 1 || rankNumber > 8) {
    return null
  }
  const file = 'abcdefgh'[fileNumber - 1]
  return `${file}${rankNumber}`
}

const pieceClassToFen = (pieceClass: string): string | null => {
  const match = pieceClass.match(/^([wb])([kqrbnp])$/i)
  if (!match) {
    return null
  }

  const color = match[1].toLowerCase()
  const piece = match[2].toLowerCase()
  return color === 'w' ? piece.toUpperCase() : piece
}

export const getChessComBoardSnapshot = (): ChessComBoardSnapshot | null => {
  const pieceNodes = Array.from(
    document.querySelectorAll<HTMLElement>('.piece[class*="square-"]')
  )

  if (pieceNodes.length === 0) {
    return null
  }

  const piecesBySquare: Record<string, string> = {}

  for (const pieceNode of pieceNodes) {
    const squareClass = Array.from(pieceNode.classList).find((className) =>
      /^square-\d\d$/.test(className)
    )
    const pieceClass = Array.from(pieceNode.classList).find((className) =>
      /^[wb][kqrbnp]$/i.test(className)
    )

    if (!squareClass || !pieceClass) {
      continue
    }

    const squareMatch = squareClass.match(/^square-(\d)(\d)$/)
    if (!squareMatch) {
      continue
    }

    const fileNumber = parseInt(squareMatch[1], 10)
    const rankNumber = parseInt(squareMatch[2], 10)
    const square = toSquare(fileNumber, rankNumber)
    const fenPiece = pieceClassToFen(pieceClass)

    if (!square || !fenPiece) {
      continue
    }

    piecesBySquare[square] = fenPiece
  }

  if (Object.keys(piecesBySquare).length === 0) {
    return null
  }

  const fenRows: string[] = []
  for (let rank = 8; rank >= 1; rank -= 1) {
    let row = ''
    let emptyRun = 0

    for (let file = 1; file <= 8; file += 1) {
      const square = toSquare(file, rank)
      const piece = square ? piecesBySquare[square] : undefined

      if (piece) {
        if (emptyRun > 0) {
          row += String(emptyRun)
          emptyRun = 0
        }
        row += piece
      } else {
        emptyRun += 1
      }
    }

    if (emptyRun > 0) {
      row += String(emptyRun)
    }
    fenRows.push(row)
  }

  return {
    piecesBySquare,
    fenPlacement: fenRows.join('/'),
    pieceCount: Object.keys(piecesBySquare).length,
  }
}
