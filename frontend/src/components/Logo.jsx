import React from "react";
import { Link } from "react-router-dom";

/** A page with one highlighted line: the product in one mark. */
export function Mark({ size = 26 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="5" y="3" width="22" height="26" rx="2" fill="#fff" stroke="#18212B" strokeWidth="2" />
      <rect x="9" y="12" width="14" height="5" fill="#FFE45C" />
      <path d="M9 9h14M9 21h10" stroke="#18212B" strokeWidth="2" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 text-ink no-underline" aria-label="Documind home">
      <Mark />
      <span className="font-serif text-xl font-semibold tracking-tight">Documind</span>
    </Link>
  );
}
