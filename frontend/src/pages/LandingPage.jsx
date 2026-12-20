import React from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useSample } from "../hooks/useSample";

// The hero shows what Documind does to a real paragraph of the sample report:
// the sentences it picks get highlighted in reading order, and the facts it
// finds appear in the margin.
function MarkedUpPage() {
  return (
    <figure className="demo sheet relative grid gap-6 p-6 sm:grid-cols-[1fr_150px] sm:p-8" aria-label="Example: a report paragraph marked up by Documind">
      <div className="font-serif text-[17px] leading-[1.75]">
        <p className="mb-3 text-sm font-sans font-semibold text-graphite">Q3 2026 Operations Report, Lahore Branch</p>
        <p>
          <span className="hl" style={{ animationDelay: "0.5s" }}>Revenue grew 18% this quarter to PKR 42 million</span>, driven by strong demand for
          the new delivery service. Average delivery time fell from 54 to 41 minutes.{" "}
          <span className="hl" style={{ animationDelay: "1.3s" }}>The finance team must complete the payroll upgrade by 15 January 2027.</span>{" "}
          Late deliveries rose to 6.5% during the monsoon weeks.{" "}
          <span className="hl" style={{ animationDelay: "2.1s" }}>Branch leads are required to submit Q4 targets by 31 December.</span>
        </p>
      </div>
      <figcaption className="flex flex-col gap-4 sm:pt-8">
        <p className="note" style={{ animationDelay: "0.9s" }}><span className="note-label">Amount</span>PKR 42 million</p>
        <p className="note" style={{ animationDelay: "1.7s" }}><span className="note-label">Deadline</span>15 Jan 2027</p>
        <p className="note" style={{ animationDelay: "2.5s" }}><span className="note-label">Obligation</span>Q4 targets due</p>
      </figcaption>
    </figure>
  );
}

const OUTPUT = [
  ["A short summary", "The opening and the highest-scoring sentences, in the order they appear, with the word count and reading time."],
  ["The sentences that matter", "Up to five sentences quoted word for word, so you can find them in the original."],
  ["Every date, amount and deadline", "Dates, money, percentages and sentences with \"must\", \"required\" or \"due\", listed in the margin."],
  ["What to do next", "Plain suggestions based on what the document contains, such as adding its deadlines to your calendar."],
];

const STEPS = [
  ["Upload", "Drop in a PDF or a photo of a page. Text is pulled out with pdfplumber, or Tesseract OCR for images."],
  ["Score", "Each sentence is scored by how many of the document's most frequent terms it uses."],
  ["Mark up", "Regular expressions find dates, amounts and obligations, and a word list rates the overall tone."],
  ["Read", "The result streams back over Server-Sent Events and can be printed or saved as a PDF."],
];

export default function LandingPage() {
  const { openSample, loading, error } = useSample();

  return (
    <main id="main-content">
      <section className="wrap grid items-center gap-12 py-14 lg:grid-cols-[1fr_1.1fr] lg:py-24">
        <div>
          <h1 className="text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.08]">Read any report in a minute.</h1>
          <p className="mt-5 max-w-[46ch] text-lg text-graphite">
            Documind summarises a PDF, marks the sentences that matter and lists every date, amount and deadline in it.
            It runs on its own text engine, so analysing a document never costs anything.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/upload" className="btn">Analyse a document</Link>
            <button type="button" className="btn-quiet" onClick={openSample} disabled={loading}>
              {loading && <Loader2 size={16} className="spin" aria-hidden="true" />}
              Try the sample report
            </button>
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-pen">{error}</p>}
          <p className="mt-6 text-sm text-graphite">No account needed. Create one to keep your documents.</p>
        </div>
        <MarkedUpPage />
      </section>

      <section className="border-t border-rule bg-sheet" aria-labelledby="output-heading">
        <div className="wrap grid gap-10 py-16 lg:grid-cols-[1fr_2fr]">
          <h2 id="output-heading" className="text-3xl">What you get back</h2>
          <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {OUTPUT.map(([title, text]) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-1 text-graphite">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="wrap py-16" aria-labelledby="how-heading">
        <h2 id="how-heading" className="text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t-2 border-ink pt-4">
              <p className="font-serif text-lg">
                <span className="mr-2 text-graphite">{i + 1}.</span>{title}
              </p>
              <p className="mt-2 text-[15px] text-graphite">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-measure text-[15px] text-graphite">
          An optional large language model (Groq's free tier, capped per day) can write the summary instead.
          If it is unavailable, Documind falls back to the local engine, so there is always a result and never a bill.
        </p>
      </section>
    </main>
  );
}
