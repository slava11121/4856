import { useEffect } from 'react';
import { useBoard } from '../context/BoardContext';

export default function Toast() {
  const { toast, clearToast } = useBoard();
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(clearToast, 4500);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);
  return toast ? (
    <div role="alert" className="toast"><span>!</span>{toast}<button aria-label="Закрыть уведомление" onClick={clearToast}>×</button></div>
  ) : null;
}
