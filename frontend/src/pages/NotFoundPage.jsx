import React from "react";
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main id="main-content" className="wrap max-w-2xl py-20">
      <h1 className="text-4xl">This page doesn't exist</h1>
      <p className="mt-3 text-graphite">The link may be out of date. You can start again from the home page.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="btn">Go to the home page</Link>
        <Link to="/upload" className="btn-quiet">Analyse a document</Link>
      </div>
    </main>
  );
}
