/**
 * Algebraic Notation (SAN) model and helpers
 * - Supports normal moves, captures, promotions, castling, check, checkmate, disambiguation, and results.
 */

export type File = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type Square = `${File}${Rank}`;

export type Color = 'w' | 'b';

export enum Piece {
    King = 'K',
    Queen = 'Q',
    Rook = 'R',
    Bishop = 'B',
    Knight = 'N',
    Pawn = 'P', // Pawn has no letter in SAN, but we keep it internally.
}

export type CastleSide = 'king' | 'queen';

export type CheckIndicator = 'none' | '+' | '#'; // check or checkmate

interface BaseMove {
    moveNumber: number; // full move index starting from 1
    color: Color;       // moving side
    check?: CheckIndicator;
    comment?: string;
}

export interface CastleMove extends BaseMove {
    kind: 'castle';
    side: CastleSide; // 'king' => 0-0, 'queen' => 0-0-0
}

export interface NormalMove extends BaseMove {
    kind: 'normal';
    piece: Piece;      // include Piece.Pawn for pawns
    to: Square;        // destination square
    capture?: boolean; // capture marker (x)
    // Disambiguation when multiple identical pieces can move to the same destination:
    fromFile?: File;   // file of moving piece (e.g., Nbd2)
    fromRank?: Rank;   // rank of moving piece (e.g., N3d2)
    // Promotions (only for pawns):
    promotion?: Exclude<Piece, Piece.Pawn>; // Q, R, B, N
}

export type SANMove = CastleMove | NormalMove;

export interface MovePair {
    number: number;
    white?: SANMove;
    black?: SANMove;
}

export function parseSAN(input: string, color: Color, moveNumber: number): SANMove {
    let san = input.trim();

    // Extract trailing check/checkmate markers first (e.g., Qh5+, e8=Q#).
    let check: CheckIndicator | undefined;
    const checkMatch = san.match(/([+#])$/);
    if (checkMatch) {
        check = checkMatch[1] as CheckIndicator;
        san = san.slice(0, -1);
    }

    // Normalize only piece/castling prefixes; keep pawn file letters lowercase.
    if (/^[kqrbn]/i.test(san)) {
        san = san.charAt(0).toUpperCase() + san.slice(1);
    }

    // Normalize castling (allow 0 or O)
    const castleNorm = san.replace(/O/gi, '0');
    if (/^0-0-0$/.test(castleNorm)) {
        return {
            kind: 'castle',
            side: 'queen',
            color,
            moveNumber,
            check,
        };
    }
    if (/^0-0$/.test(castleNorm)) {
        return {
            kind: 'castle',
            side: 'king',
            color,
            moveNumber,
            check,
        };
    }

    // Try to parse piece moves vs pawn moves
    // Piece: [KQRBN]? disambiguation([a-h]? [1-8]?) capture? 'x'? destination [a-h][1-8] promotion? (=Q/R/B/N) (ignored for pieces)
    // Pawn capture: ([a-h])x([a-h][1-8])(=([QRBN]))?
    // Pawn quiet:   ([a-h][1-8])(=([QRBN]))?
    const isPiece = /^[KQRBN]/i.test(san);
    if (isPiece) {
        const m = san.match(/^([KQRBN])([a-h]?)([1-8]?)(x?)([a-h][1-8])$/i);
        if (!m) {
            throw new Error(`Invalid SAN for piece move: ${input}`);
        }
        const [, pChar, df, dr, cap, dest] = m;

        const piece = ({
            K: Piece.King,
            Q: Piece.Queen,
            R: Piece.Rook,
            B: Piece.Bishop,
            N: Piece.Knight,
        } as const)[pChar.toUpperCase() as 'K' | 'Q' | 'R' | 'B' | 'N'];

        const fromFile = df ? (df.toLowerCase() as File) : undefined;
        const fromRank = dr ? (parseInt(dr, 10) as Rank) : undefined;

        return {
            kind: 'normal',
            piece,
            to: dest.toLowerCase() as Square,
            capture: cap.toLowerCase() === 'x' ? true : undefined,
            fromFile,
            fromRank,
            color,
            moveNumber,
            check,
        };
    }

    // Pawn moves
    const pawnCapture = san.match(/^([a-h])x([a-h][1-8])(=([QRBN]))?$/i);
    if (pawnCapture) {
        const [, fromFile, dest, , promo] = pawnCapture;
        return {
            kind: 'normal',
            piece: Piece.Pawn,
            to: dest.toLowerCase() as Square,
            capture: true,
            fromFile: fromFile.toLowerCase() as File, // SAN requires this for pawn captures
            promotion: promo ? ({ Q: Piece.Queen, R: Piece.Rook, B: Piece.Bishop, N: Piece.Knight } as const)[promo.toUpperCase() as 'Q' | 'R' | 'B' | 'N'] : undefined,
            color,
            moveNumber,
            check,
        };
    }

    const pawnQuiet = san.match(/^([a-h][1-8])(=([QRBN]))?$/i);
    if (pawnQuiet) {
        const [, dest, , promo] = pawnQuiet;
        return {
            kind: 'normal',
            piece: Piece.Pawn,
            to: dest.toLowerCase() as Square,
            promotion: promo ? ({ Q: Piece.Queen, R: Piece.Rook, B: Piece.Bishop, N: Piece.Knight } as const)[promo.toUpperCase() as 'Q' | 'R' | 'B' | 'N'] : undefined,
            color,
            moveNumber,
            check,
        };
    }

    throw new Error(`Unrecognized SAN: ${input}`);
}

/**
 * Convert a parsed SAN move into a comprehensive, human-friendly description.
 * Examples:
 * - N3d2 => "the knight on 3 moves to d2"
 * - Nbd2 => "the knight on b moves to d2"
 * - Qxb7+ => "the queen captures on b7 giving check"
 * - e8=Q# => "the pawn moves to e8 and promotes to queen giving checkmate"
 * - exd8=Q => "the pawn on e captures on d8 and promotes to queen"
 * - e3 => "pawn moved to e3"
 * - 0-0 => "castles kingside"
 */
export function describeSANMove(move: SANMove): string {
    const pieceName = (p: Piece): string =>
        ({
            [Piece.King]: 'king',
            [Piece.Queen]: 'queen',
            [Piece.Rook]: 'rook',
            [Piece.Bishop]: 'bishop',
            [Piece.Knight]: 'knight',
            [Piece.Pawn]: 'pawn',
        } as const)[p];

    const checkSuffix =
        move.check === '+' ? ' giving check' : move.check === '#' ? ' giving checkmate' : '';

    if (move.kind === 'castle') {
        const sideText = move.side === 'king' ? 'kingside' : 'queenside';
        return `castles ${sideText}${checkSuffix}`;
    }

    // Normal move
    const who = `the ${pieceName(move.piece)}`;

    const disambig = (() => {
        const parts: string[] = [];
        if (move.fromFile) parts.push(move.fromFile);
        if (move.fromRank) parts.push(String(move.fromRank));
        return parts.length ? ` on ${parts.join('')}` : '';
    })();

    const action = move.capture ? 'captures on' : 'moves to';
    const dest = move.to;

    const promo = move.promotion ? ` and promotes to ${pieceName(move.promotion)}` : '';

    // Prefer concise past-tense phrasing for a simple quiet pawn move (e.g., e3).
    if (
        move.piece === Piece.Pawn &&
        !move.capture &&
        !move.fromFile &&
        !move.fromRank &&
        !move.promotion
    ) {
        return `pawn moved to ${dest}${checkSuffix}`;
    }

    return `${who}${disambig} ${action} ${dest}${promo}${checkSuffix}`;
}
