import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useBoard } from '../context/BoardContext';

export default function BoardsPage() {
  const { state, change } = useBoard();
  const [title, setTitle] = useState('');
  const { present } = state.timeline;
  const createBoard = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    change({ kind: 'ADD_BOARD', id: crypto.randomUUID(), title: title.trim() });
    setTitle('');
  };
  const rename = (id: string, oldName: string) => {
    const title = window.prompt('Новое название доски', oldName);
    if (title?.trim()) change({ kind: 'RENAME_BOARD', id, title });
  };
  const remove = (id: string, title: string) => {
    if (window.confirm(`Удалить доску «${title}» со всеми колонками и карточками?`)) change({ kind: 'DELETE_BOARD', id });
  };
  return (
    <div className="boards-page">
      <div className="eyebrow">ВАШЕ РАБОЧЕЕ ПРОСТРАНСТВО</div>
      <div className="page-heading"><div><h1>Мои доски<span className="heading-star">✦</span></h1><p>Организуйте идеи, задачи и проекты в одном месте.</p></div><div className="stats-bubble">{present.boardOrder.length} досок</div></div>
      <div className="section-label">ВСЕ ПРОЕКТЫ</div>
      <div className="board-grid">
        {present.boardOrder.map((id, i) => {
          const board = present.boardsById[id];
          if (!board) return null;
          const count = board.columnIds.reduce((sum, colId) => sum + (present.columnsById[colId]?.cardIds.length ?? 0), 0);
          return <div key={id} className="board-tile">
            <Link to={`/boards/${id}`} className={`board-cover cover-${i % 4}`}><span className="cover-pattern">◈</span><span className="cover-icon">▦</span></Link>
            <div className="board-tile-bottom"><div><Link to={`/boards/${id}`} className="board-title">{board.title}</Link><p>{board.columnIds.length} колонок · {count} карточек</p></div><div className="tile-actions"><button aria-label={`Переименовать доску ${board.title}`} title="Переименовать" onClick={() => rename(id, board.title)}>✎</button><button aria-label={`Удалить доску ${board.title}`} title="Удалить" onClick={() => remove(id, board.title)}>×</button></div></div>
          </div>;
        })}
        <form className="new-board-tile" onSubmit={createBoard}><span className="create-graphic">＋</span><h2>Создать доску</h2><p>Новое пространство для ваших задач</p><input aria-label="Название новой доски" placeholder="Название доски" value={title} onChange={event => setTitle(event.target.value)}/><button type="submit" className="primary-btn">Создать</button></form>
      </div>
      <div className="help-card"><span className="help-symbol">✳</span><div><strong>Начните с чистого листа</strong><p>Создайте доску, добавьте колонки и перетаскивайте карточки между этапами работы.</p></div></div>
    </div>
  );
}
