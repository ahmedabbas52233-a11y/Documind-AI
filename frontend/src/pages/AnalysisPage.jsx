import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { streamAnalysis } from "../api/documents";

const TONE = {
  positive: { label: "Positive", className: "text-leaf" },
  negative: { label: "Negative", className: "text-pen" },
  neutral: { label: "Neutral", className: "text-ink" },
};

// Wraps the parts of `text` that match one of `phrases` in a highlighter mark.
function Highlighted({ text, phrases }) {
  const found = phrases
    .map((p) => p.replace(/…$/, "").trim())
    .filter((p) => p.length > 20 && text.includes(p))
    .map((p) => ({ start: text.indexOf(p), end: text.indexOf(p) + p.length }))
    .sort((a, b) => a.start - b.start)
    .filter((r, i, all) => i === 0 || r.start >= all[i - 1].end);

  const parts = [];
  let at = 0;
  found.forEach((r, i) => {
    parts.push(text.slice(at, r.start));
    parts.push(<mark key={i} className="hl bg-transparent text-ink">{text.slice(r.start, r.end)}</mark>);
    at = r.end;
  });
  parts.push(text.slice(at));
  return parts;
}

function MarginList({ label, items }) {
  if (!items?.length) return null;
  return (
    <div className="note">
      <span className="note-label">{label}</span>
      <ul className="space-y-1.5">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </div>
  );
}

function asText(result, filename) {
  const facts = result.facts || {};
  const section = (title, lines) => (lines?.length ? ["", title, ...lines.map((l) => `- ${l}`)] : []);
  return [
    `Documind analysis of ${filename || "a document"}`,
    `Created ${new Date().toLocaleString()}`,
    `Tone: ${result.sentiment}`,
    "",
    "Summary",
    result.analysis || "",
    ...section("Key sentences", result.key_points),
    ...section("Dates", facts.dates),
    ...section("Amounts", facts.amounts),
    ...section("Percentages", facts.percentages),
    ...section("Obligations and deadlines", facts.obligations),
    ...section("What to do next", result.recommendations),
  ].join("\n");
}

export default function AnalysisPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { documentId, filename } = state || {};
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const run = useCallback(() => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setResult(null);
    setError(null);
    streamAnalysis(documentId, ctrl.signal)
      .then(setResult)
      .catch((err) => err.name !== "AbortError" && setError(err.message));
  }, [documentId]);

  useEffect(() => {
    if (!documentId) {
      navigate("/upload", { replace: true });
      return undefined;
    }
    run();
    return () => abortRef.current?.abort();
  }, [documentId, navigate, run]);

  const download = () => {
    const url = URL.createObjectURL(new Blob([asText(result, filename)], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `documind-${documentId}.txt` });
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!documentId) return null;

  const tone = result ? TONE[result.sentiment] || TONE.neutral : null;
  const facts = result?.facts || {};
  const stats = result?.stats;
  const paragraphs = (result?.analysis || "").split(/\n+/).filter(Boolean);

  return (
    <main id="main-content" className="wrap py-10 sm:py-14">
      <div className="no-print mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link to="/upload" className="text-[15px] font-medium text-graphite hover:text-ink">Analyse another document</Link>
        {result && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-quiet py-2" onClick={download}>Download as text</button>
            <button type="button" className="btn py-2" onClick={() => window.print()}>Print or save as PDF</button>
          </div>
        )}
      </div>

      <h1 className="text-[clamp(1.8rem,3.5vw,2.6rem)] leading-tight">{filename || "Your document"}</h1>

      {!result && !error && (
        <div className="mt-8 flex items-center gap-3 text-graphite" aria-live="polite">
          <Loader2 size={18} className="spin" aria-hidden="true" />
          Reading the document and marking it up. This takes a few seconds.
        </div>
      )}

      {error && (
        <div role="alert" className="mt-8 max-w-measure">
          <p className="border-l-2 border-pen pl-3 text-pen">The analysis did not finish: {error}</p>
          <button type="button" className="btn mt-5" onClick={run}>Run the analysis again</button>
        </div>
      )}

      {result && (
        <>
          <p className="mt-3 text-graphite">
            {stats ? `${stats.words.toLocaleString()} words, about ${stats.reading_minutes} min to read. ` : ""}
            Tone: <span className={`font-semibold ${tone.className}`}>{tone.label}</span>
            {result.engine === "groq" ? ". Summary written by a language model." : "."}
          </p>

          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
            <article className="sheet px-6 py-8 sm:px-10 sm:py-10">
              <h2 className="text-2xl">Summary</h2>
              <p className="mt-1 text-[15px] text-graphite">The two most important sentences are highlighted.</p>
              <div className="mt-4 max-w-measure space-y-4 font-serif text-[17px] leading-[1.75]">
                {paragraphs.map((p, i) => (
                  <p key={i}><Highlighted text={p} phrases={(result.key_points || []).slice(0, 2)} /></p>
                ))}
              </div>

              {result.key_points?.length > 0 && (
                <section className="mt-10" aria-labelledby="key-heading">
                  <h2 id="key-heading" className="text-2xl">The sentences that matter</h2>
                  <p className="mt-1 text-[15px] text-graphite">Quoted from the document, most important first.</p>
                  <ol className="mt-5 max-w-measure space-y-4">
                    {result.key_points.map((point, i) => (
                      <li key={point} className="grid grid-cols-[1.5rem_1fr] font-serif text-[17px] leading-relaxed">
                        <span className="font-sans text-sm leading-7 text-graphite">{i + 1}</span>
                        <blockquote>{point}</blockquote>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {result.recommendations?.length > 0 && (
                <section className="mt-10 border-t border-rule pt-8" aria-labelledby="next-heading">
                  <h2 id="next-heading" className="text-2xl">What to do next</h2>
                  <ul className="mt-4 max-w-measure list-disc space-y-2 pl-5 marker:text-graphite">
                    {result.recommendations.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </section>
              )}
            </article>

            <aside aria-label="Facts found in the document" className="flex flex-col gap-6 lg:pt-10">
              <MarginList label="Dates" items={facts.dates} />
              <MarginList label="Amounts" items={facts.amounts} />
              <MarginList label="Percentages" items={facts.percentages} />
              <MarginList label="Obligations and deadlines" items={facts.obligations} />
              <MarginList label="Most frequent terms" items={result.keywords?.slice(0, 6)} />
              {!facts.dates?.length && !facts.amounts?.length && !facts.obligations?.length && (
                <p className="note">
                  <span className="note-label">Facts</span>
                  No dates, amounts or deadlines were found in this document.
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
