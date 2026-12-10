import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useBoard } from '../context/BoardContext';
import CardModal from '../components/CardModal';
import VirtualColumn from '../components/VirtualColumn';
import type { TaskCard } from '../model/types';

export default function BoardPage() {
  const { id = '' } = useParams();
  const { state, change } = useBoard();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const data = state.timeline.present;
  const board = data.boardsById[id];
  const q = (params.get('q') ?? '').toLowerCase().trim();
  const tagsParam = params.get('tags') ?? '';
  const tags = useMemo(() => tagsParam.split(',').filter(Boolean), [tagsParam]);
  const searchRef = useRef<HTMLInputElement>(null);
  const [modal, setModal] = useState<{ columnId: string; cardId?: string } | null>(null);

  const allTags = useMemo(() => {
    if (!board) return [];
    const result = new Set<string>();
    for (const columnId of board.columnIds) {
      for (const cardId of data.columnsById[columnId]?.cardIds ?? []) {
        data.cardsById[cardId]?.tags.forEach(tag => result.add(tag));
      }
    }
    return [...result].sort((a, b) => a.localeCompare(b, 'ru'));
  }, [board, data.columnsById, data.cardsById]);

  const setFilter = (key: 'q' | 'tags', value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const toggleTag = (tag: string) => {
    const selected = tags.includes(tag) ? tags.filter(value => value !== tag) : [...tags, tag];
    setFilter('tags', selected.join(','));
  };
  const openNew = useCallback(() => {
    if (board?.columnIds[0]) setModal({ columnId: board.columnIds[0] });
  }, [board]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const editing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName) || target?.isContentEditable;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !editing) {
        event.preventDefault();
        if (event.shiftKey && state.timeline.future.length) change({ kind: 'REDO' });
        else if (!event.shiftKey && state.timeline.past.length) change({ kind: 'UNDO' });
        return;
      }
      if (editing || event.altKey || event.ctrlKey || event.metaKey || modal) return;
      if (event.key === '/') { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key.toLowerCase() === 'n') { event.preventDefault(); openNew(); }
      if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        const items = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-card-focus]'));
        if (!items.length) return;
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        if (index === -1) return;
        const currentColumn = items[index].dataset.columnId;
        const isVertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
        const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
        let next = index + direction;
        if (isVertical) {
          while (next >= 0 && next < items.length && items[next].dataset.columnId !== currentColumn) next += direction;
          if (next < 0 || next >= items.length) return;
        }
        if (items[next]) { event.preventDefault(); items[next].focus(); }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [change, modal, openNew, state.timeline.future.length, state.timeline.past.length]);

  if (!board) {
    return <section className="error-state"><div className="error-symbol">?</div><h1>Доска не найдена</h1><p>Доска с таким адресом не существует или была удалена.</p><Link className="primary-btn" to="/boards">К списку досок</Link></section>;
  }

  const renameBoard = () => {
    const title = window.prompt('Новое имя доски', board.title);
    if (title?.trim()) change({ kind: 'RENAME_BOARD', id: board.id, title });
  };
  const deleteBoard = () => {
    if (!window.confirm(`Удалить доску «${board.title}»?`)) return;
    change({ kind: 'DELETE_BOARD', id: board.id });
    navigate('/boards');
  };
  const addColumn = () => {
    const title = window.prompt('Название колонки', 'Новая колонка');
    if (title?.trim()) change({ kind: 'ADD_COLUMN', id: crypto.randomUUID(), boardId: board.id, title });
  };
  const renameColumn = (columnId: string) => {
    const column = data.columnsById[columnId];
    const title = window.prompt('Новое название колонки', column.title);
    if (title?.trim()) change({ kind: 'RENAME_COLUMN', id: columnId, title });
  };
  const deleteColumn = (columnId: string) => {
    if (window.confirm('Удалить колонку и все её карточки?')) change({ kind: 'DELETE_COLUMN', id: columnId });
  };
  const generate = (columnId: string) => {
    if (!window.confirm('Добавить 10 000 карточек в эту колонку?')) return;
    const baseId = crypto.randomUUID();
    const cards: TaskCard[] = Array.from({ length: 10_000 }, (_, i) => ({
      id: `${baseId}-${i}`,
      columnId,
      title: `Тестовая задача #${i + 1}`,
      description: 'Карточка для проверки виртуализации большого списка',
      tags: i % 4 === 0 ? ['Тестирование'] : ['Разработка'],
    }));
    change({ kind: 'BULK_ADD_CARDS', columnId, cards });
  };
  const saveModal = (title: string, description: string, nextTags: string[]) => {
    if (!modal) return;
    if (modal.cardId) change({ kind: 'UPDATE_CARD', id: modal.cardId, title, description, tags: nextTags });
    else change({ kind: 'ADD_CARD', id: crypto.randomUUID(), columnId: modal.columnId, title, description, tags: nextTags });
    setModal(null);
  };
  const deleteModalCard = () => {
    if (!modal?.cardId) return;
    change({ kind: 'DELETE_CARD', id: modal.cardId });
    setModal(null);
  };
  const move = (cardId: string, targetColumnId: string, targetIndex: number) => {
    change({ kind: 'MOVE_CARD', id: cardId, targetColumnId, targetIndex });
  };
  const taskCount = board.columnIds.reduce((total, colId) => total + (data.columnsById[colId]?.cardIds.length ?? 0), 0);
  const editing = modal?.cardId ? data.cardsById[modal.cardId] : undefined;

  return (
    <div className="board-page">
      <div className="breadcrumbs"><Link to="/boards">Мои доски</Link><span> / </span><span>{board.title}</span></div>
      <div className="board-heading">
        <div><p className="eyebrow">РАБОЧАЯ ДОСКА</p><div className="board-title-row"><h1>{board.title}</h1><button className="inline-edit" onClick={renameBoard} aria-label="Переименовать доску">✎</button></div><p className="board-subtitle">{board.columnIds.length} колонок <span>·</span> {taskCount.toLocaleString('ru-RU')} карточек</p></div>
        <div className="board-toolbar"><button className="subtle-btn" onClick={() => change({ kind: 'UNDO' })} disabled={!state.timeline.past.length} title="Ctrl+Z">↶ Отменить</button><button className="subtle-btn" onClick={() => change({ kind: 'REDO' })} disabled={!state.timeline.future.length} title="Ctrl+Shift+Z">↷ Повторить</button><button className="primary-btn" onClick={openNew} disabled={!board.columnIds.length}>＋ Новая карточка</button><button className="icon-btn danger" onClick={deleteBoard} aria-label="Удалить доску" title="Удалить доску">♲</button></div>
      </div>
      <div className="filter-bar">
        <div className="search-box"><span>⌕</span><input ref={searchRef} aria-label="Поиск карточек" placeholder="Поиск по карточкам... (/)" value={params.get('q') ?? ''} onChange={event => setFilter('q', event.target.value)}/>{q && <button aria-label="Очистить поиск" onClick={() => setFilter('q', '')}>×</button>}</div>
        <div className="tag-filters"><span className="filter-label">Теги</span>{allTags.map(tag => <button key={tag} className={`tag-filter ${tags.includes(tag) ? 'selected' : ''}`} onClick={() => toggleTag(tag)}>{tags.includes(tag) ? '✓ ' : ''}{tag}</button>)}{tags.length > 0 && <button className="clear-filters" onClick={() => setFilter('tags', '')}>Сбросить</button>}</div>
      </div>
      <div className="kanban">
        {board.columnIds.map(columnId => {
          const column = data.columnsById[columnId];
          if (!column) return null;
          return <VirtualColumn key={column.id} column={column} data={data} q={q} tags={tags} onEdit={(c, card) => setModal({ columnId: c, cardId: card?.id })} onMove={move} onRename={renameColumn} onDelete={deleteColumn} onGenerate={generate}/>;
        })}
        <button className="new-column" onClick={addColumn}><span>＋</span> Добавить колонку</button>
      </div>
      <p className="board-hint">Перетаскивайте карточки между колонками. Чтобы добавить 10 000 задач, нажмите «10k» внизу нужной колонки.</p>
      {modal && data.columnsById[modal.columnId] && <CardModal card={editing} columnTitle={data.columnsById[modal.columnId].title} onClose={() => setModal(null)} onSave={saveModal} onDelete={modal.cardId ? deleteModalCard : undefined}/>}
    </div>
  );
}
