import { Link } from 'react-router-dom';

// Показывается для любого адреса, которого нет в списке маршрутов (path="*").
function NotFoundPage() {
  return (
    <section className="not-found">
      <h1>404</h1>
      <p>Страница не найдена: такого адреса в приложении нет.</p>
      <Link to="/">← На главную</Link>
    </section>
  );
}

export default NotFoundPage;
