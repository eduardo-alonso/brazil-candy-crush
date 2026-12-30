import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Shape } from '@/game/boards';

const TILES = ['#8A9BAB', '#8093A5'];

/** The floor of the board: one tile for each cell, with a rim around the whole shape. */
export const BoardTiles = memo(function BoardTiles({ shape, cell }: { shape: Shape; cell: number }) {
  const rim = Math.max(cell * 0.09, 1.5);
  const round = cell * 0.24;
  const isOpen = (row: number, col: number) => Boolean(shape[row]?.[col]);
  const cells = shape.flatMap((line, row) => line.flatMap((open, col) => (open ? [{ row, col }] : [])));

  /** Only the corners that stick out are round. */
  const corners = (row: number, col: number, radius: number) => {
    const [up, down] = [isOpen(row - 1, col), isOpen(row + 1, col)];
    const [before, after] = [isOpen(row, col - 1), isOpen(row, col + 1)];
    return {
      borderTopLeftRadius: up || before ? 0 : radius,
      borderTopRightRadius: up || after ? 0 : radius,
      borderBottomLeftRadius: down || before ? 0 : radius,
      borderBottomRightRadius: down || after ? 0 : radius,
    };
  };

  return (
    <>
      {/* Tiles a little too big, side by side underneath, show only around the edges. */}
      {cells.map(({ row, col }) => (
        <View
          key={`rim-${row}-${col}`}
          style={[
            styles.rim,
            {
              left: col * cell - rim,
              top: row * cell - rim,
              width: cell + rim * 2,
              height: cell + rim * 2,
            },
            corners(row, col, round + rim),
          ]}
        />
      ))}
      {cells.map(({ row, col }) => (
        <View
          key={`tile-${row}-${col}`}
          style={[
            styles.tile,
            {
              left: col * cell,
              top: row * cell,
              width: cell,
              height: cell,
              backgroundColor: TILES[(row + col) % 2],
            },
            corners(row, col, round),
          ]}
        />
      ))}
    </>
  );
});

const styles = StyleSheet.create({
  rim: {
    position: 'absolute',
    backgroundColor: '#3F627F',
  },
  tile: {
    position: 'absolute',
  },
});
