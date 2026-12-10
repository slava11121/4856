import { describe, expect, it } from 'vitest';
import { applyChange, applyEvent, createTimeline, HISTORY_LIMIT, initStore, storeReducer } from './reducer';
import { createSeed } from './seed';
import type { Change, Data, TaskCard } from './types';

function base(): Data { return createSeed(); }

describe('нормализованный CRUD и иммутабельность', () => {
  it('создание, переименование и удаление доски', () => {
    const before = base();
    const created = applyChange(before, { kind: 'ADD_BOARD', id: 'b2', title: ' Вторая ' });
    expect(created.boardOrder).toContain('b2');
    expect(created.boardsById.b2.title).toBe('Вторая');
    expect(before.boardOrder).not.toContain('b2');
    const renamed = applyChange(created, { kind: 'RENAME_BOARD', id: 'b2', title: 'Новое' });
    expect(renamed.boardsById.b2.title).toBe('Новое');
    const deleted = applyChange(renamed, { kind: 'DELETE_BOARD', id: 'b2' });
    expect(deleted.boardsById.b2).toBeUndefined();
    expect(deleted.boardOrder).not.toContain('b2');
  });

  it('удаление доски каскадно удаляет все её колонки и карточки', () => {
    const deleted = applyChange(base(), { kind: 'DELETE_BOARD', id: 'board-demo' });
    expect(deleted.boardOrder).toEqual([]);
    expect(deleted.columnsById).toEqual({});
    expect(deleted.cardsById).toEqual({});
  });

  it('полный CRUD для колонок', () => {
    let data = base();
    data = applyChange(data, { kind: 'ADD_COLUMN', id: 'c5', boardId: 'board-demo', title: 'Тест' });
    expect(data.boardsById['board-demo'].columnIds).toContain('c5');
    data = applyChange(data, { kind: 'RENAME_COLUMN', id: 'c5', title: 'Проверка' });
    expect(data.columnsById.c5.title).toBe('Проверка');
    data = applyChange(data, { kind: 'DELETE_COLUMN', id: 'c5' });
    expect(data.columnsById.c5).toBeUndefined();
    expect(data.boardsById['board-demo'].columnIds).not.toContain('c5');
  });

  it('удаление колонки уничтожает её карточки и сохраняет остальные', () => {
    const before = base();
    const deleted = applyChange(before, { kind: 'DELETE_COLUMN', id: 'col-backlog' });
    expect(deleted.cardsById['card-demo-0']).toBeUndefined();
    expect(deleted.cardsById['card-demo-2']).toBeDefined();
    expect(before.cardsById['card-demo-0']).toBeDefined();
  });

  it('полный CRUD карточки: создать, изменить, удалить', () => {
    const original = base();
    const created = applyChange(original, { kind: 'ADD_CARD', id: 'c99', columnId: 'col-todo', title: 'Первая' });
    expect(created.cardsById.c99).toMatchObject({ title: 'Первая', tags: [] });
    expect(original.cardsById.c99).toBeUndefined();
    const changed = applyChange(created, { kind: 'UPDATE_CARD', id: 'c99', title: 'Новая', description: 'Описание', tags: ['Важное'] });
    expect(changed.cardsById.c99).toMatchObject({ title: 'Новая', description: 'Описание', tags: ['Важное'] });
    expect(created.cardsById.c99.title).toBe('Первая');
    const deleted = applyChange(changed, { kind: 'DELETE_CARD', id: 'c99' });
    expect(deleted.cardsById.c99).toBeUndefined();
    expect(deleted.columnsById['col-todo'].cardIds).not.toContain('c99');
  });

  it('перенос между колонками обновляет ссылку на колонку и порядок', () => {
    const before = base();
    const changed = applyChange(before, { kind: 'MOVE_CARD', id: 'card-demo-0', targetColumnId: 'col-todo', targetIndex: 0 });
    expect(changed.cardsById['card-demo-0'].columnId).toBe('col-todo');
    expect(changed.columnsById['col-todo'].cardIds[0]).toBe('card-demo-0');
    expect(changed.columnsById['col-backlog'].cardIds).not.toContain('card-demo-0');
    expect(before.cardsById['card-demo-0'].columnId).toBe('col-backlog');
  });

  it('перенос внутри колонки правильно меняет порядок', () => {
    const changed = applyChange(base(), { kind: 'MOVE_CARD', id: 'card-demo-0', targetColumnId: 'col-backlog', targetIndex: 1 });
    expect(changed.columnsById['col-backlog'].cardIds).toEqual(['card-demo-1', 'card-demo-0']);
  });

  it('генерирует 10 000 карточек одной операцией', () => {
    const bulk: TaskCard[] = Array.from({ length: 10_000 }, (_, i) => ({ id: `bulk-${i}`, columnId: 'col-todo', title: `${i}`, description: '', tags: [] }));
    const changed = applyChange(base(), { kind: 'BULK_ADD_CARDS', columnId: 'col-todo', cards: bulk });
    expect(changed.columnsById['col-todo'].cardIds.length).toBe(10_002);
    expect(Object.keys(changed.cardsById).length).toBe(10_007);
  });

  it('отклоняет недопустимые команды без изменения state', () => {
    const initial = base();
    const invalid: Change[] = [
      { kind: 'ADD_BOARD', id: 'board-demo', title: 'Дубль' },
      { kind: 'RENAME_BOARD', id: 'none', title: 'Нет' },
      { kind: 'DELETE_BOARD', id: 'none' },
      { kind: 'ADD_COLUMN', id: 'bad', boardId: 'none', title: 'Нет' },
      { kind: 'RENAME_COLUMN', id: 'none', title: 'Нет' },
      { kind: 'DELETE_COLUMN', id: 'none' },
      { kind: 'ADD_CARD', id: 'x', columnId: 'none', title: 'Нет' },
      { kind: 'UPDATE_CARD', id: 'none', title: 'Нет', description: '', tags: [] },
      { kind: 'DELETE_CARD', id: 'none' },
      { kind: 'MOVE_CARD', id: 'none', targetColumnId: 'col-todo', targetIndex: 0 },
      { kind: 'BULK_ADD_CARDS', columnId: 'none', cards: [] },
    ];
    invalid.forEach(change => expect(applyChange(initial, change)).toBe(initial));
  });
});

describe('Undo/Redo и оптимистичные изменения', () => {
  it('откатывает и повторяет изменение', () => {
    const initial = createTimeline(base());
    const added = applyEvent(initial, { kind: 'ADD_BOARD', id: 'second', title: 'Вторая' });
    const undone = applyEvent(added, { kind: 'UNDO' });
    expect(undone.present.boardsById.second).toBeUndefined();
    expect(undone.future.length).toBe(1);
    const redone = applyEvent(undone, { kind: 'REDO' });
    expect(redone.present.boardsById.second).toBeDefined();
    expect(redone.future).toEqual([]);
  });

  it('не делает лишнего при пустой истории', () => {
    const state = createTimeline(base());
    expect(applyEvent(state, { kind: 'UNDO' })).toBe(state);
    expect(applyEvent(state, { kind: 'REDO' })).toBe(state);
  });

  it('хранит не менее 50 шагов', () => {
    let timeline = createTimeline(base());
    for (let i = 0; i < 80; i++) timeline = applyEvent(timeline, { kind: 'ADD_BOARD', id: `b-${i}`, title: `Доска ${i}` });
    expect(timeline.past.length).toBe(80);
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(50);
  });

  it('ACK подтверждает оптимистичную операцию', () => {
    let store = initStore(base());
    store = storeReducer(store, { type: 'OPTIMISTIC', tx: '1', event: { kind: 'ADD_BOARD', id: 'one', title: 'One' } });
    expect(store.timeline.present.boardsById.one).toBeDefined();
    store = storeReducer(store, { type: 'ACK', tx: '1' });
    expect(store.pending).toHaveLength(0);
    expect(store.confirmed.present.boardsById.one).toBeDefined();
  });

  it('REJECT откатывает ошибку и переигрывает более поздние изменения', () => {
    let store = initStore(base());
    store = storeReducer(store, { type: 'OPTIMISTIC', tx: '1', event: { kind: 'ADD_BOARD', id: 'bad', title: 'Ошибка' } });
    store = storeReducer(store, { type: 'OPTIMISTIC', tx: '2', event: { kind: 'ADD_BOARD', id: 'good', title: 'Новая' } });
    store = storeReducer(store, { type: 'REJECT', tx: '1' });
    expect(store.timeline.present.boardsById.bad).toBeUndefined();
    expect(store.timeline.present.boardsById.good).toBeDefined();
    store = storeReducer(store, { type: 'ACK', tx: '2' });
    expect(store.confirmed.present.boardsById.good).toBeDefined();
  });

  it('переопределяет состояние при сообщении из другой вкладки', () => {
    let store = initStore(base());
    const snapshot = applyChange(base(), { kind: 'ADD_BOARD', id: 'remote', title: 'Между вкладками' });
    store = storeReducer(store, { type: 'REMOTE', snapshot });
    expect(store.timeline.present.boardsById.remote).toBeDefined();
    expect(store.pending).toHaveLength(0);
  });

  it('не дублирует транзакции и игнорирует неизвестный ACK', () => {
    const state = initStore(base());
    const event = { kind: 'ADD_BOARD' as const, id: 'b', title: 'B' };
    const first = storeReducer(state, { type: 'OPTIMISTIC', tx: 't', event });
    expect(storeReducer(first, { type: 'OPTIMISTIC', tx: 't', event })).toBe(first);
    expect(storeReducer(first, { type: 'ACK', tx: 'nope' })).toBe(first);
  });
});
