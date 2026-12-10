import type { Change, Data, Event, Store, StoreAction, Timeline } from './types';

export const HISTORY_LIMIT = 100;

/** Чистая функция: во всех ветках старые объекты и массивы остаются неизменными. */
export function applyChange(data: Data, change: Change): Data {
  const { boardsById: boards, columnsById: columns, cardsById: cards } = data;
  switch (change.kind) {
    case 'ADD_BOARD': {
      if (boards[change.id] || !change.title.trim()) return data;
      return { ...data, boardsById: { ...boards, [change.id]: { id: change.id, title: change.title.trim(), columnIds: [] } }, boardOrder: [...data.boardOrder, change.id] };
    }
    case 'RENAME_BOARD': {
      const board = boards[change.id];
      if (!board || !change.title.trim() || board.title === change.title.trim()) return data;
      return { ...data, boardsById: { ...boards, [change.id]: { ...board, title: change.title.trim() } } };
    }
    case 'DELETE_BOARD': {
      const board = boards[change.id];
      if (!board) return data;
      const nextBoards = { ...boards }; delete nextBoards[change.id];
      const nextColumns = { ...columns };
      const nextCards = { ...cards };
      board.columnIds.forEach((id) => {
        columns[id]?.cardIds.forEach((cardId) => { delete nextCards[cardId]; });
        delete nextColumns[id];
      });
      return { boardsById: nextBoards, boardOrder: data.boardOrder.filter(id => id !== change.id), columnsById: nextColumns, cardsById: nextCards };
    }
    case 'ADD_COLUMN': {
      const board = boards[change.boardId];
      if (!board || columns[change.id] || !change.title.trim()) return data;
      return {
        ...data,
        boardsById: { ...boards, [board.id]: { ...board, columnIds: [...board.columnIds, change.id] } },
        columnsById: { ...columns, [change.id]: { id: change.id, boardId: board.id, title: change.title.trim(), cardIds: [] } },
      };
    }
    case 'RENAME_COLUMN': {
      const column = columns[change.id];
      if (!column || !change.title.trim() || column.title === change.title.trim()) return data;
      return { ...data, columnsById: { ...columns, [column.id]: { ...column, title: change.title.trim() } } };
    }
    case 'DELETE_COLUMN': {
      const column = columns[change.id];
      if (!column) return data;
      const board = boards[column.boardId];
      const nextColumns = { ...columns }; delete nextColumns[column.id];
      const nextCards = { ...cards };
      column.cardIds.forEach(id => { delete nextCards[id]; });
      return {
        ...data, columnsById: nextColumns, cardsById: nextCards,
        boardsById: board ? { ...boards, [board.id]: { ...board, columnIds: board.columnIds.filter(id => id !== column.id) } } : boards,
      };
    }
    case 'ADD_CARD': {
      const column = columns[change.columnId];
      if (!column || cards[change.id] || !change.title.trim()) return data;
      return {
        ...data,
        cardsById: { ...cards, [change.id]: { id: change.id, columnId: column.id, title: change.title.trim(), description: change.description ?? '', tags: change.tags ?? [] } },
        columnsById: { ...columns, [column.id]: { ...column, cardIds: [...column.cardIds, change.id] } },
      };
    }
    case 'UPDATE_CARD': {
      const card = cards[change.id];
      if (!card || !change.title.trim()) return data;
      return { ...data, cardsById: { ...cards, [card.id]: { ...card, title: change.title.trim(), description: change.description, tags: [...change.tags] } } };
    }
    case 'DELETE_CARD': {
      const card = cards[change.id];
      if (!card) return data;
      const column = columns[card.columnId];
      const nextCards = { ...cards }; delete nextCards[card.id];
      return {
        ...data, cardsById: nextCards,
        columnsById: column ? { ...columns, [column.id]: { ...column, cardIds: column.cardIds.filter(id => id !== card.id) } } : columns,
      };
    }
    case 'MOVE_CARD': {
      const card = cards[change.id];
      const target = columns[change.targetColumnId];
      if (!card || !target) return data;
      const source = columns[card.columnId];
      if (!source || source.boardId !== target.boardId) return data;
      // targetIndex — индекс вставки ПОСЛЕ удаления карточки из исходной колонки.
      const sourceIds = source.cardIds.filter(id => id !== card.id);
      const destinationIds = source.id === target.id ? sourceIds : [...target.cardIds];
      const index = Math.max(0, Math.min(destinationIds.length, change.targetIndex));
      destinationIds.splice(index, 0, card.id); // изменяется новая копия, state не мутируется
      if (source.id === target.id && destinationIds.every((id, i) => id === source.cardIds[i])) return data;
      return {
        ...data,
        columnsById: {
          ...columns,
          [source.id]: { ...source, cardIds: sourceIds },
          [target.id]: { ...target, cardIds: destinationIds },
        },
        cardsById: source.id === target.id ? cards : { ...cards, [card.id]: { ...card, columnId: target.id } },
      };
    }
    case 'BULK_ADD_CARDS': {
      const column = columns[change.columnId];
      if (!column || !change.cards.length) return data;
      const added: Record<string, typeof change.cards[number]> = {};
      const ids: string[] = [];
      for (const card of change.cards) {
        if (cards[card.id] || added[card.id]) continue;
        added[card.id] = { ...card, columnId: column.id };
        ids.push(card.id);
      }
      if (!ids.length) return data;
      return {
        ...data,
        cardsById: { ...cards, ...added },
        columnsById: { ...columns, [column.id]: { ...column, cardIds: [...column.cardIds, ...ids] } },
      };
    }
  }
}

export function createTimeline(present: Data): Timeline {
  return { present, past: [], future: [] };
}

export function applyEvent(timeline: Timeline, event: Event): Timeline {
  if (event.kind === 'UNDO') {
    if (!timeline.past.length) return timeline;
    return {
      past: timeline.past.slice(0, -1),
      present: timeline.past[timeline.past.length - 1],
      future: [timeline.present, ...timeline.future].slice(0, HISTORY_LIMIT),
    };
  }
  if (event.kind === 'REDO') {
    if (!timeline.future.length) return timeline;
    return {
      past: [...timeline.past, timeline.present].slice(-HISTORY_LIMIT),
      present: timeline.future[0],
      future: timeline.future.slice(1),
    };
  }
  const next = applyChange(timeline.present, event);
  if (next === timeline.present) return timeline;
  return { past: [...timeline.past, timeline.present].slice(-HISTORY_LIMIT), present: next, future: [] };
}

export function initStore(data: Data): Store {
  const timeline = createTimeline(data);
  return { timeline, confirmed: timeline, pending: [] };
}

/** При сбое API пересоздаём состояние из подтверждённого + оставшиеся операции. */
export function storeReducer(store: Store, action: StoreAction): Store {
  switch (action.type) {
    case 'OPTIMISTIC': {
      if (store.pending.some(item => item.tx === action.tx)) return store;
      const timeline = applyEvent(store.timeline, action.event);
      if (timeline === store.timeline) return store;
      return { ...store, timeline, pending: [...store.pending, { tx: action.tx, event: action.event }] };
    }
    case 'ACK':
    case 'REJECT': {
      const index = store.pending.findIndex(item => item.tx === action.tx);
      if (index === -1) return store;
      const matched = store.pending[index];
      const before = store.pending.slice(0, index);
      const after = store.pending.slice(index + 1);
      let confirmed = store.confirmed;
      for (const item of before) confirmed = applyEvent(confirmed, item.event);
      if (action.type === 'ACK') confirmed = applyEvent(confirmed, matched.event);
      let timeline = confirmed;
      for (const item of after) timeline = applyEvent(timeline, item.event);
      return { timeline, confirmed, pending: after };
    }
    case 'REMOTE': return initStore(action.snapshot);
  }
}
