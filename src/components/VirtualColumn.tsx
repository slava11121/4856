import { useMemo, useRef, useState, type DragEvent } from 'react';
import type { Column, Data, TaskCard } from '../model/types';

export const ROW_HEIGHT = 122;
const OVERSCAN = 5;
const VIEWPORT_HEIGHT = 540;

type Props = {
  column: Column;
  data: Data;
  q: string;
  tags: string[];
  onEdit: (columnId: string, card?: TaskCard) => void;
  onMove: (cardId: string, destinationId: string, index: number) => void;
  onRename: (columnId: string) => void;
  onDelete: (columnId: string) => void;
  onGenerate: (columnId: string) => void;
};

export default function VirtualColumn({ column, data, q, tags, onEdit, onMove, onRename, onDelete, onGenerate }: Props) {
  const [scrollTop, setScrollTop] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const ids = useMemo(() => column.cardIds.filter(id => {
    const card = data.cardsById[id];
    if (!card) return false;
    const queryMatch = !q || `${card.title} ${card.description} ${card.tags.join(' ')}`.toLowerCase().includes(q);
    const tagMatch = !tags.length || tags.every(tag => card.tags.includes(tag));
    return queryMatch && tagMatch;
  }), [column.cardIds, data.cardsById, q, tags]);

  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const end = Math.min(ids.length, Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN);
  const visible = ids.slice(start, end);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const id = event.dataTransfer.getData('text/plain');
    const card = data.cardsById[id];
    if (!card) return;
    const source = data.columnsById[card.columnId];
    if (!source || source.boardId !== column.boardId) return;
    const bounds = listRef.current?.getBoundingClientRect();
    const position = bounds ? event.clientY - bounds.top + (listRef.current?.scrollTop ?? 0) : 0;
    const filteredIndex = Math.max(0, Math.min(ids.length, Math.floor(position / ROW_HEIGHT)));
    const beforeId = ids[filteredIndex];
    let index = beforeId ? column.cardIds.indexOf(beforeId) : column.cardIds.length;
    if (source.id === column.id && source.cardIds.indexOf(id) < index) index -= 1;
    onMove(id, column.id, index);
  };

  return (
    <section className={`board-column ${isDragOver ? 'drag-over' : ''}`} aria-label={`Колонка ${column.title}`}>
      <header className="column-header">
        <div className="column-title"><span className="column-marker"/><h2>{column.title}</h2><span className="count-pill">{column.cardIds.length}</span></div>
        <div className="column-menu">
          <button className="icon-btn" aria-label={`Переименовать колонку ${column.title}`} title="Переименовать" onClick={() => onRename(column.id)}>✎</button>
          <button className="icon-btn" aria-label={`Удалить колонку ${column.title}`} title="Удалить" onClick={() => onDelete(column.id)}>×</button>
        </div>
      </header>
      <div
        ref={listRef}
        className="virtual-viewport"
        onScroll={event => setScrollTop(event.currentTarget.scrollTop)}
        onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setIsDragOver(true); }}
        onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setIsDragOver(false); }}
        onDrop={onDrop}
        data-testid={`drop-${column.id}`}
      >
        <div className="virtual-inner" style={{ height: Math.max(ids.length * ROW_HEIGHT, 105) }}>
          {visible.map((id, offset) => {
            const card = data.cardsById[id];
            if (!card) return null;
            return (
              <div key={id} className="virtual-row" style={{ top: (start + offset) * ROW_HEIGHT }}>
                <article
                  className="task-card" draggable onDragStart={event => {
                    event.dataTransfer.setData('text/plain', card.id);
                    event.dataTransfer.effectAllowed = 'move';
                  }} data-testid={`card-${id}`}
                >
                  <button className="task-open" data-card-focus data-column-id={column.id} onClick={() => onEdit(column.id, card)} aria-label={`Редактировать: ${card.title}`}>
                    <span className="card-title">{card.title}</span>
                    {card.description && <span className="card-description">{card.description}</span>}
                    <span className="card-footer">
                      <span className="card-tags">{card.tags.slice(0, 2).map(tag => <span className={`tag ${tag === 'Важно' ? 'tag-hot' : ''}`} key={tag}>{tag}</span>)}</span>
                      <span className="card-grip" aria-hidden="true">⠿</span>
                    </span>
                  </button>
                </article>
              </div>
            );
          })}
          {ids.length === 0 && <div className="empty-column">{column.cardIds.length ? 'Нет совпадений' : 'Пока нет карточек'}<span>Перетащите сюда задачу или создайте новую</span></div>}
        </div>
      </div>
      <footer className="column-footer">
        <button className="add-task-btn" onClick={() => onEdit(column.id)}>＋ Добавить карточку</button>
        <button className="seed-btn" onClick={() => onGenerate(column.id)} title="Сгенерировать 10 000 карточек">10k</button>
      </footer>
    </section>
  );
}
