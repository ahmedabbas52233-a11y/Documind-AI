import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import apiClient from "../api/client";
import { errorMessage } from "../api/documents";
import { useAuth } from "../contexts/AuthContext";

const size = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const date = (iso) =>
  iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

export default function HistoryPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async (p) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get(`/history?page=${p}&page_size=10`);
      setItems(data.items);
      setTotal(data.total);
      setPages(Math.max(1, data.pages));
      setPage(p);
    } catch (err) {
      setError(errorMessage(err, "Your documents could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) load(1);
  }, [isAuthenticated, load]);

  const remove = async (doc) => {
    if (!window.confirm(`Delete "${doc.filename}"? This can't be undone.`)) return;
    setDeleting(doc.id);
    try {
      await apiClient.delete(`/history/${doc.id}`);
      setItems((list) => list.filter((d) => d.id !== doc.id));
      setTotal((t) => t - 1);
    } catch (err) {
      setError(errorMessage(err, "That document could not be deleted."));
    } finally {
      setDeleting(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <main id="main-content" className="wrap max-w-2xl py-16">
        <h1 className="text-4xl">Your documents</h1>
        <p className="mt-3 text-graphite">Sign in to see the documents you have analysed.</p>
        <div className="mt-6 flex gap-3">
          <Link to="/login" className="btn">Sign in</Link>
          <Link to="/register" className="btn-quiet">Create account</Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className="wrap max-w-4xl py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Your documents</h1>
          <p className="mt-2 text-graphite" aria-live="polite">
            {loading ? "Loading" : `${total} document${total === 1 ? "" : "s"}`}
          </p>
        </div>
        <Link to="/upload" className="btn">Analyse a document</Link>
      </div>

      {error && <p role="alert" className="mt-6 border-l-2 border-pen pl-3 text-pen">{error}</p>}

      {!loading && !error && items.length === 0 && (
        <p className="mt-10 border-t border-rule pt-6 text-graphite">
          Nothing here yet. Documents you analyse while signed in are listed here so you can open them again.
        </p>
      )}

      {items.length > 0 && (
        <ul className="mt-8 divide-y divide-rule border-y border-rule">
          {items.map((doc) => (
            <li key={doc.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold" title={doc.filename}>{doc.filename}</p>
                <p className="text-sm text-graphite">{date(doc.created_at)}, {size(doc.file_size)}</p>
              </div>
              <button
                type="button"
                className="link text-[15px]"
                onClick={() => navigate("/analysis", { state: { documentId: doc.id, filename: doc.filename } })}
              >
                Open analysis
              </button>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-[15px] font-medium text-graphite hover:text-pen disabled:opacity-60"
                onClick={() => remove(doc)}
                disabled={deleting === doc.id}
              >
                {deleting === doc.id && <Loader2 size={14} className="spin" aria-hidden="true" />}
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-4 text-[15px]">
          <button type="button" className="btn-quiet py-1.5" onClick={() => load(page - 1)} disabled={page <= 1 || loading}>Previous</button>
          <span className="text-graphite">Page {page} of {pages}</span>
          <button type="button" className="btn-quiet py-1.5" onClick={() => load(page + 1)} disabled={page >= pages || loading}>Next</button>
        </nav>
      )}
    </main>
  );
}
