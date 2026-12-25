// components/Navbar.tsx

import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import '../index.css';

interface NavItem {
  label: string;
  path: string;
}

const navItems: NavItem[] = [
  { label: "Home", path: '/' },
  { label: "Contacts", path: "/contact" },
  { label: "About", path: "/about" },
  { label: "Services", path: "/services" },
];

export default function Navbar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const toggleMenu = () => setIsMobileMenuOpen(prev => !prev);
  const closeMenu = () => setIsMobileMenuOpen(false);

  return (
    <>
      <nav className="navbar">
        <div className="navbar-container">
          <Link to="/" className="navbar-logo" onClick={closeMenu}>
            UwU Novels
          </Link>
        </div>

        <button
          className="mobile-menu-icon"
          onClick={toggleMenu}
          aria-label="Toggle navigation"
          aria-expanded={isMobileMenuOpen}
        >
          {isMobileMenuOpen ? '✕' : '☰'}
        </button>

        <ul className={`nav-menu ${isMobileMenuOpen ? 'active': ''}`}>
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => 
                isActive ? 'nav-link active-link' : 'nav-link'
              }
              onClick={closeMenu}
            >
              {item.label}
            </NavLink>
          ))}
        </ul>
      </nav>
    </>
  )
}