import type { ChessComBoardSnapshot } from './boardConfig'
import { Piece, type Color, type SANMove, type Square } from './notations'

type Coord = { file: number; rank: number }

export interface RuleValidationResult {
	invalid: boolean
	reason?: string
	candidates?: Square[]
}

const FILES = 'abcdefgh'

const toCoord = (square: string): Coord | null => {
	if (!/^[a-h][1-8]$/i.test(square)) {
		return null
	}

	const file = FILES.indexOf(square[0].toLowerCase()) + 1
	const rank = parseInt(square[1], 10)
	if (file < 1 || rank < 1 || rank > 8) {
		return null
	}

	return { file, rank }
}

const toSquare = (coord: Coord): Square | null => {
	if (coord.file < 1 || coord.file > 8 || coord.rank < 1 || coord.rank > 8) {
		return null
	}
	return `${FILES[coord.file - 1]}${coord.rank}` as Square
}

const isWhitePiece = (piece: string): boolean => piece === piece.toUpperCase()

const isFriendlyPiece = (piece: string, color: Color): boolean =>
	color === 'w' ? isWhitePiece(piece) : !isWhitePiece(piece)

const isOpponentPiece = (piece: string, color: Color): boolean =>
	color === 'w' ? !isWhitePiece(piece) : isWhitePiece(piece)

const pieceToFenChar = (piece: Piece, color: Color): string => {
	const base =
		piece === Piece.Pawn
			? 'P'
			: piece === Piece.Knight
				? 'N'
				: piece === Piece.Bishop
					? 'B'
					: piece === Piece.Rook
						? 'R'
						: piece === Piece.Queen
							? 'Q'
							: 'K'

	return color === 'w' ? base : base.toLowerCase()
}

const getPieceAt = (board: ChessComBoardSnapshot, square: string): string | undefined =>
	board.piecesBySquare[square]

const isPathClear = (
	board: ChessComBoardSnapshot,
	from: Coord,
	to: Coord,
	fileStep: number,
	rankStep: number
): boolean => {
	let file = from.file + fileStep
	let rank = from.rank + rankStep

	while (file !== to.file || rank !== to.rank) {
		const square = toSquare({ file, rank })
		if (!square) {
			return false
		}
		if (getPieceAt(board, square)) {
			return false
		}
		file += fileStep
		rank += rankStep
	}

	return true
}

const canPieceReach = (
	board: ChessComBoardSnapshot,
	fromSquare: Square,
	toSquareValue: Square,
	piece: Piece,
	color: Color,
	capture: boolean
): boolean => {
	const from = toCoord(fromSquare)
	const to = toCoord(toSquareValue)
	if (!from || !to) {
		return false
	}

	const targetPiece = getPieceAt(board, toSquareValue)
	if (capture) {
		if (!targetPiece) {
			// Allow en passant shape only; board snapshots do not contain move history.
			if (piece !== Piece.Pawn) {
				return false
			}
		} else if (!isOpponentPiece(targetPiece, color)) {
			return false
		}
	} else if (targetPiece) {
		return false
	}

	const df = to.file - from.file
	const dr = to.rank - from.rank
	const absDf = Math.abs(df)
	const absDr = Math.abs(dr)

	switch (piece) {
		case Piece.Knight:
			return (absDf === 1 && absDr === 2) || (absDf === 2 && absDr === 1)

		case Piece.Bishop:
			if (absDf !== absDr || absDf === 0) {
				return false
			}
			return isPathClear(board, from, to, Math.sign(df), Math.sign(dr))

		case Piece.Rook:
			if (!((df === 0 && dr !== 0) || (dr === 0 && df !== 0))) {
				return false
			}
			return isPathClear(
				board,
				from,
				to,
				df === 0 ? 0 : Math.sign(df),
				dr === 0 ? 0 : Math.sign(dr)
			)

		case Piece.Queen: {
			const isDiagonal = absDf === absDr && absDf !== 0
			const isStraight = (df === 0 && dr !== 0) || (dr === 0 && df !== 0)
			if (!isDiagonal && !isStraight) {
				return false
			}
			return isPathClear(
				board,
				from,
				to,
				df === 0 ? 0 : Math.sign(df),
				dr === 0 ? 0 : Math.sign(dr)
			)
		}

		case Piece.King:
			return absDf <= 1 && absDr <= 1 && !(absDf === 0 && absDr === 0)

		case Piece.Pawn: {
			const direction = color === 'w' ? 1 : -1
			const startRank = color === 'w' ? 2 : 7

			if (capture) {
				const isDiagonalCapture = absDf === 1 && dr === direction
				if (!isDiagonalCapture) {
					return false
				}

				// If destination is empty but shape is diagonal forward by one,
				// treat it as potentially valid en passant.
				return true
			}

			if (df !== 0) {
				return false
			}

			if (dr === direction) {
				return !targetPiece
			}

			if (dr === 2 * direction && from.rank === startRank) {
				const middleSquare = toSquare({ file: from.file, rank: from.rank + direction })
				if (!middleSquare) {
					return false
				}
				return !targetPiece && !getPieceAt(board, middleSquare)
			}

			return false
		}
	}
}

const validateCastle = (board: ChessComBoardSnapshot, move: SANMove): RuleValidationResult => {
	if (move.kind !== 'castle') {
		return { invalid: true, reason: 'Not a castling rule' }
	}

	const color = move.color
	const kingSquare = color === 'w' ? 'e1' : 'e8'
	const king = getPieceAt(board, kingSquare)
	if (!king || !isFriendlyPiece(king, color) || king.toUpperCase() !== 'K') {
		return { invalid: true, reason: `No ${color === 'w' ? 'white' : 'black'} king on ${kingSquare}` }
	}

	if (move.side === 'king') {
		const rookSquare = color === 'w' ? 'h1' : 'h8'
		const rook = getPieceAt(board, rookSquare)
		const passSquares = color === 'w' ? (['f1', 'g1'] as const) : (['f8', 'g8'] as const)

		if (!rook || !isFriendlyPiece(rook, color) || rook.toUpperCase() !== 'R') {
			return { invalid: true, reason: `No rook on ${rookSquare} for kingside castling` }
		}

		if (passSquares.some((sq) => getPieceAt(board, sq))) {
			return { invalid: true, reason: 'Squares between king and rook are occupied' }
		}

		return { invalid: false }
	}

	const rookSquare = color === 'w' ? 'a1' : 'a8'
	const rook = getPieceAt(board, rookSquare)
	const emptySquares = color === 'w' ? (['b1', 'c1', 'd1'] as const) : (['b8', 'c8', 'd8'] as const)

	if (!rook || !isFriendlyPiece(rook, color) || rook.toUpperCase() !== 'R') {
		return { invalid: true, reason: `No rook on ${rookSquare} for queenside castling` }
	}

	if (emptySquares.some((sq) => getPieceAt(board, sq))) {
		return { invalid: true, reason: 'Squares between king and rook are occupied' }
	}

	return { invalid: false }
}

export const validateRuleAgainstBoard = (
	board: ChessComBoardSnapshot,
	rule: SANMove
): RuleValidationResult => {
	if (rule.kind === 'castle') {
		return validateCastle(board, rule)
	}

	const expectedPiece = pieceToFenChar(rule.piece, rule.color)
	const destination = rule.to

	if (!toCoord(destination)) {
		return { invalid: true, reason: `Invalid destination square: ${destination}` }
	}

	if (rule.promotion && rule.piece !== Piece.Pawn) {
		return { invalid: true, reason: 'Only pawns can promote' }
	}

	if (rule.piece === Piece.Pawn) {
		const destRank = parseInt(destination[1], 10)
		const shouldPromote = (rule.color === 'w' && destRank === 8) || (rule.color === 'b' && destRank === 1)
		if (shouldPromote && !rule.promotion) {
			return { invalid: true, reason: 'Pawn reaching last rank must include promotion' }
		}
		if (!shouldPromote && rule.promotion) {
			return { invalid: true, reason: 'Promotion is only valid on the last rank' }
		}
	}

	const candidateSquares = Object.entries(board.piecesBySquare)
		.filter(([square, piece]) => {
			if (piece !== expectedPiece) {
				return false
			}
			if (rule.fromFile && square[0] !== rule.fromFile) {
				return false
			}
			if (rule.fromRank && parseInt(square[1], 10) !== rule.fromRank) {
				return false
			}
			return true
		})
		.map(([square]) => square as Square)

	if (candidateSquares.length === 0) {
		return {
			invalid: true,
			reason: `No ${rule.color === 'w' ? 'white' : 'black'} ${rule.piece.toLowerCase()} matches the rule filters`,
		}
	}

	const legalCandidates = candidateSquares.filter((from) =>
		canPieceReach(board, from, destination, rule.piece, rule.color, !!rule.capture)
	)

	if (legalCandidates.length === 0) {
		return {
			invalid: true,
			reason: 'No piece can legally reach destination under current board configuration',
			candidates: candidateSquares,
		}
	}

	return { invalid: false, candidates: legalCandidates }
}

export const isRuleInvalid = (board: ChessComBoardSnapshot, rule: SANMove): boolean =>
	validateRuleAgainstBoard(board, rule).invalid
