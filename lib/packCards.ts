/**
 * lib/packCards.ts
 *
 * Where each card goes in two columns when every card is only as tall as
 * what it holds. Cards keep their order, left then right, and never change
 * column when one of them grows; a full-width card starts under both.
 * Positions are in rows of `rowPx`, for a CSS grid with small fixed rows.
 */

export interface CardToPack {
  isWide: boolean;
  /** In pixels. */
  height: number;
}

export interface CardPlace {
  column: 1 | 2;
  /** First grid row, counted from 1. */
  rowStart: number;
  /** Rows covered, the gap under the card included. */
  rowSpan: number;
}

export function packCards(cards: readonly CardToPack[], gapPx: number, rowPx: number): CardPlace[] {
  let columnEnds: readonly [number, number] = [1, 1];
  let isLeftNext = true;
  return cards.map(({ isWide, height }) => {
    const rowSpan = Math.max(1, Math.ceil((height + gapPx) / rowPx));
    if (isWide) {
      const rowStart = Math.max(...columnEnds);
      columnEnds = [rowStart + rowSpan, rowStart + rowSpan];
      isLeftNext = true;
      return { column: 1, rowStart, rowSpan };
    }
    const column = isLeftNext ? 1 : 2;
    const rowStart = columnEnds[column - 1];
    columnEnds = column === 1 ? [rowStart + rowSpan, columnEnds[1]] : [columnEnds[0], rowStart + rowSpan];
    isLeftNext = !isLeftNext;
    return { column, rowStart, rowSpan };
  });
}
