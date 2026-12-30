import type { StepEvent } from '@/game/use-game';

/** `span` is the width of the grid and `cell` the width of one of its cells, in points. */
export type FxProps = { event: StepEvent | null; cell: number; span: number };
