import { NavLink } from 'react-router-dom';

// Шапка сайта. NavLink отличается от Link тем, что знает, активна ли ссылка
// (адрес совпал), и передаёт это в className — так подсвечивается текущий пункт.
const linkClass = ({ isActive }) => (isActive ? 'navbar__link navbar__link--active' : 'navbar__link');

function Navbar() {
  return (
    <header className="navbar">
      <span className="navbar__brand">🎬 Фильмы</span>
      <nav className="navbar__menu" aria-label="Основное меню">
        {/* end: «/» активна только на главной, а не на всех страницах, начинающихся с «/» */}
        <NavLink to="/" end className={linkClass}>
          Главная
        </NavLink>
        <NavLink to="/search" className={linkClass}>
          Поиск фильмов
        </NavLink>
      </nav>
    </header>
  );
}

export default Navbar;
