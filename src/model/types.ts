export type Id = string;
export type Board = { id: Id; title: string; columnIds: Id[] };
export type Column = { id: Id; boardId: Id; title: string; cardIds: Id[] };
export type TaskCard = {
  id: Id;
  columnId: Id;
  title: string;
  description: string;
  tags: string[];
};

/** Нормализованное хранилище: сущности по id + отдельные массивы порядка. */
export type Data = {
  boardsById: Record<Id, Board>;
  boardOrder: Id[];
  columnsById: Record<Id, Column>;
  cardsById: Record<Id, TaskCard>;
};

export type Change =
  | { kind: 'ADD_BOARD'; id: Id; title: string }
  | { kind: 'RENAME_BOARD'; id: Id; title: string }
  | { kind: 'DELETE_BOARD'; id: Id }
  | { kind: 'ADD_COLUMN'; id: Id; boardId: Id; title: string }
  | { kind: 'RENAME_COLUMN'; id: Id; title: string }
  | { kind: 'DELETE_COLUMN'; id: Id }
  | { kind: 'ADD_CARD'; id: Id; columnId: Id; title: string; description?: string; tags?: string[] }
  | { kind: 'UPDATE_CARD'; id: Id; title: string; description: string; tags: string[] }
  | { kind: 'DELETE_CARD'; id: Id }
  | { kind: 'MOVE_CARD'; id: Id; targetColumnId: Id; targetIndex: number }
  | { kind: 'BULK_ADD_CARDS'; columnId: Id; cards: TaskCard[] };

export type Event = Change | { kind: 'UNDO' } | { kind: 'REDO' };
export type Timeline = { past: Data[]; present: Data; future: Data[] };
export type Store = {
  timeline: Timeline;
  confirmed: Timeline;
  pending: { tx: string; event: Event }[];
};
export type StoreAction =
  | { type: 'OPTIMISTIC'; tx: string; event: Event }
  | { type: 'ACK'; tx: string }
  | { type: 'REJECT'; tx: string }
  | { type: 'REMOTE'; snapshot: Data };
