import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import Logo from "./Logo";

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-[15px] font-medium transition-colors ${
    isActive ? "bg-ink text-paper" : "text-graphite hover:text-ink"
  }`;

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const signOut = () => {
    logout();
    setOpen(false);
    navigate("/");
  };

  const links = (
    <>
      <NavLink to="/upload" className={linkClass} onClick={() => setOpen(false)}>Analyse a document</NavLink>
      {isAuthenticated && (
        <NavLink to="/history" className={linkClass} onClick={() => setOpen(false)}>Your documents</NavLink>
      )}
    </>
  );

  return (
    <header className="no-print border-b border-rule bg-paper">
      <nav aria-label="Main" className="wrap flex h-16 items-center justify-between gap-4">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">
          {links}
          <span className="mx-3 h-5 w-px bg-rule" aria-hidden="true" />
          {isAuthenticated ? (
            <>
              <span className="max-w-[180px] truncate text-sm text-graphite" title={user?.email}>{user?.email}</span>
              <button type="button" onClick={signOut} className="ml-3 text-[15px] font-medium text-graphite hover:text-ink">
                Sign out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>Sign in</NavLink>
              <NavLink to="/register" className="btn ml-2 py-1.5">Create account</NavLink>
            </>
          )}
        </div>

        <button
          type="button"
          className="rounded-md p-2 text-ink md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-nav" className="wrap flex flex-col gap-1 border-t border-rule pb-4 pt-3 md:hidden">
          {links}
          {isAuthenticated ? (
            <button type="button" onClick={signOut} className="px-3 py-1.5 text-left text-[15px] font-medium text-graphite">
              Sign out ({user?.email})
            </button>
          ) : (
            <>
              <NavLink to="/login" className={linkClass} onClick={() => setOpen(false)}>Sign in</NavLink>
              <NavLink to="/register" className={linkClass} onClick={() => setOpen(false)}>Create account</NavLink>
            </>
          )}
        </div>
      )}
    </header>
  );
}
