import type { Data, TaskCard } from './types';

const samples: { title: string; description: string; tags: string[]; columnId: string }[] = [
  { title: 'Составить план релиза', description: 'Согласовать объём работ и сроки.', tags: ['Планирование'], columnId: 'col-backlog' },
  { title: 'Подготовить референсы', description: 'Подобрать примеры интерфейсов.', tags: ['Дизайн'], columnId: 'col-backlog' },
  { title: 'Проработать структуру данных', description: 'Нормализовать доски, колонки и карточки.', tags: ['Разработка'], columnId: 'col-todo' },
  { title: 'Нарисовать макеты', description: 'Подготовить адаптивные состояния.', tags: ['Дизайн'], columnId: 'col-todo' },
  { title: 'Реализовать drag-and-drop', description: 'Без сторонних библиотек.', tags: ['Разработка', 'Важно'], columnId: 'col-progress' },
  { title: 'Проверить авторизацию', description: 'Учебная задача для примера.', tags: ['Тестирование'], columnId: 'col-progress' },
  { title: 'Настроить проект', description: 'React + TypeScript + Vite.', tags: ['Разработка'], columnId: 'col-done' },
];

export function createSeed(): Data {
  const cardsById: Record<string, TaskCard> = {};
  const columnsById = {
    'col-backlog': { id: 'col-backlog', boardId: 'board-demo', title: 'Идеи', cardIds: [] as string[] },
    'col-todo': { id: 'col-todo', boardId: 'board-demo', title: 'К выполнению', cardIds: [] as string[] },
    'col-progress': { id: 'col-progress', boardId: 'board-demo', title: 'В работе', cardIds: [] as string[] },
    'col-done': { id: 'col-done', boardId: 'board-demo', title: 'Готово', cardIds: [] as string[] },
  };
  samples.forEach((card, i) => {
    const id = `card-demo-${i}`;
    cardsById[id] = { id, ...card };
    columnsById[card.columnId as keyof typeof columnsById].cardIds.push(id);
  });
  return {
    boardsById: {
      'board-demo': {
        id: 'board-demo', title: 'Запуск проекта',
        columnIds: ['col-backlog', 'col-todo', 'col-progress', 'col-done'],
      },
    },
    boardOrder: ['board-demo'],
    columnsById,
    cardsById,
  };
}
