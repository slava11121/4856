import { Link } from 'react-router';
export default function NotFound() {
  return <section className="error-state"><div className="error-symbol">404</div><h1>Страница не найдена</h1><p>Похоже, такой страницы здесь нет.</p><Link className="primary-btn" to="/boards">Вернуться к доскам</Link></section>;
}
