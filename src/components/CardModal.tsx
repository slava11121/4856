import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import type { TaskCard } from '../model/types';

type Props = {
  card?: TaskCard;
  columnTitle: string;
  onClose: () => void;
  onSave: (title: string, description: string, tags: string[]) => void;
  onDelete?: () => void;
};

export default function CardModal({ card, columnTitle, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState(card?.title ?? '');
  const [description, setDescription] = useState(card?.description ?? '');
  const [tagsText, setTagsText] = useState(card?.tags.join(', ') ?? '');
  const modalRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    titleRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(modalRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []);
      if (!focusable.length) { event.preventDefault(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      opener?.focus();
    };
  }, [onClose]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;
    const tags = [...new Set(tagsText.split(',').map(tag => tag.trim()).filter(Boolean))].slice(0, 8);
    onSave(title.trim(), description, tags);
  };
  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };
  const target = document.getElementById('modal-root') ?? document.body;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={handleBackdropClick}>
      <div className="modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-head">
          <div><p className="eyebrow">{columnTitle}</p><h2 id="modal-title">{card ? 'Редактировать карточку' : 'Новая карточка'}</h2></div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть окно">×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label htmlFor="task-title">Название задачи</label>
          <input ref={titleRef} id="task-title" required value={title} onChange={event => setTitle(event.target.value)} placeholder="Например: подготовить презентацию" />
          <label htmlFor="task-desc">Описание</label>
          <textarea id="task-desc" rows={4} value={description} onChange={event => setDescription(event.target.value)} placeholder="Добавьте детали задачи…" />
          <label htmlFor="task-tags">Теги <span className="muted">(через запятую)</span></label>
          <input id="task-tags" value={tagsText} onChange={event => setTagsText(event.target.value)} placeholder="Дизайн, Важно" />
          <div className="modal-actions">
            {onDelete && <button className="danger-text" type="button" onClick={onDelete}>Удалить карточку</button>}
            <div className="modal-actions-right"><button className="subtle-btn" type="button" onClick={onClose}>Отмена</button><button className="primary-btn" type="submit">{card ? 'Сохранить' : 'Создать карточку'}</button></div>
          </div>
        </form>
      </div>
    </div>,
    target,
  );
}
