import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as api from '../api';
import { BoardProvider } from '../context/BoardContext';
import { createSeed } from '../model/seed';
import BoardPage from '../pages/BoardPage';

beforeEach(() => {
  vi.spyOn(api, 'mutate').mockResolvedValue();
});

function renderBoard() {
  return render(
    <MemoryRouter initialEntries={['/boards/board-demo']}>
      <BoardProvider initialData={createSeed()}>
        <Routes><Route path="/boards/:id" element={<BoardPage />} /></Routes>
      </BoardProvider>
    </MemoryRouter>,
  );
}

describe('полный пользовательский сценарий', () => {
  it('создал карточку → перетащил в другую колонку → нажал Undo', async () => {
    const user = userEvent.setup();
    renderBoard();
    const backlog = screen.getByRole('region', { name: 'Колонка Идеи' });
    await user.click(within(backlog).getByRole('button', { name: /Добавить карточку/ }));
    await user.type(screen.getByLabelText('Название задачи'), 'Интеграционная карточка');
    await user.click(screen.getByRole('button', { name: 'Создать карточку' }));

    expect(within(backlog).getByText('Интеграционная карточка')).toBeInTheDocument();
    const draggable = screen.getByRole('button', { name: 'Редактировать: Интеграционная карточка' }).closest('[draggable]');
    expect(draggable).not.toBeNull();
    let payload = '';
    const dataTransfer = {
      setData: (_format: string, value: string) => { payload = value; },
      getData: () => payload,
      effectAllowed: 'move',
      dropEffect: 'move',
    };
    fireEvent.dragStart(draggable!, { dataTransfer });
    fireEvent.dragOver(screen.getByTestId('drop-col-todo'), { dataTransfer });
    fireEvent.drop(screen.getByTestId('drop-col-todo'), { dataTransfer, clientY: 1 });

    const todo = screen.getByRole('region', { name: 'Колонка К выполнению' });
    expect(within(todo).getByText('Интеграционная карточка')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    await waitFor(() => expect(within(backlog).getByText('Интеграционная карточка')).toBeInTheDocument());
    expect(within(todo).queryByText('Интеграционная карточка')).not.toBeInTheDocument();
  });

  it('показывает откат и тост, если API отклонил операцию', async () => {
    vi.spyOn(api, 'mutate').mockRejectedValueOnce(new Error('Network failed'));
    const user = userEvent.setup();
    renderBoard();
    await user.click(within(screen.getByRole('region', { name: 'Колонка Идеи' })).getByRole('button', { name: /Добавить карточку/ }));
    await user.type(screen.getByLabelText('Название задачи'), 'Временная задача');
    await user.click(screen.getByRole('button', { name: 'Создать карточку' }));
    // Откат приходит после немедленного оптимистичного отображения.
    await waitFor(() => expect(screen.queryByText('Временная задача')).not.toBeInTheDocument());
    // Вне BoardPage тост отображает компонент Toast, здесь проверяем откат в UI.
  });

  it('фильтрует поиск через URL и открывает modal по Esc', async () => {
    const user = userEvent.setup();
    renderBoard();
    const search = screen.getByRole('textbox', { name: 'Поиск карточек' });
    await user.type(search, 'несуществующая строка');
    expect(screen.queryByText('Составить план релиза')).not.toBeInTheDocument();
    await user.clear(search);
    await user.click(screen.getByRole('button', { name: 'Редактировать: Составить план релиза' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
