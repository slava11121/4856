import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { BoardProvider } from './context/BoardContext';
import ErrorBoundary from './components/ErrorBoundary';
import Toast from './components/Toast';

const BoardsPage = lazy(() => import('./pages/BoardsPage'));
const BoardPage = lazy(() => import('./pages/BoardPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

type Theme = 'light' | 'dark';
function getInitialTheme(): Theme {
  const stored = localStorage.getItem('orbit-theme');
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function Layout() {
  const location = useLocation();
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('orbit-theme', theme);
  }, [theme]);
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/boards" className="brand" aria-label="Orbit Board — доски">
          <span className="brand-symbol">◈</span><strong>orbit<span>board</span></strong>
        </Link>
        <div className="topbar-right">
          <div className="topbar-caption">Пространство / <strong>Мои доски</strong></div>
          <button className="theme-toggle" aria-label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'} onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? '☀' : '☾'} <span>{theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</span>
          </button>
          <div className="avatar" title="Учебный проект">OB</div>
        </div>
      </header>
      <div className="layout-row">
        <aside className="sidebar">
          <div className="sidebar-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
          <Link className={`side-link ${location.pathname === '/boards' ? 'active' : ''}`} to="/boards"><span>▦</span> Все доски</Link>
          <div className="sidebar-divider" />
          <div className="sidebar-label">ПОДСКАЗКИ</div>
          <p className="sidebar-tip"><kbd>N</kbd> Новая карточка<br/><kbd>/</kbd> Поиск<br/><kbd>Ctrl</kbd> + <kbd>Z</kbd> Отмена</p>
          <div className="sidebar-bottom"><span className="live-dot"/> Изменения сохраняются локально</div>
        </aside>
        <main className="content">
          <Suspense fallback={<div className="loading">Загружаем доску…</div>}>
            <Routes>
              <Route path="/" element={<Navigate to="/boards" replace />} />
              <Route path="/boards" element={<BoardsPage />} />
              <Route path="/boards/:id" element={<ErrorBoundary key={location.pathname}><BoardPage /></ErrorBoundary>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Toast />
    </div>
  );
}

export default function App() {
  return <BrowserRouter><BoardProvider><Layout /></BoardProvider></BrowserRouter>;
}
