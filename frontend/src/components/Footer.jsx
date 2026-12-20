import React from "react";

export default function Footer() {
  return (
    <footer className="no-print mt-auto border-t border-rule">
      <div className="wrap flex flex-col gap-2 py-8 text-sm text-graphite sm:flex-row sm:items-center sm:justify-between">
        <p>
          Built by{" "}
          <a className="link" href="https://www.linkedin.com/in/ahmadabbashussain" target="_blank" rel="noopener noreferrer">
            Ahmad Abbas Hussain
          </a>{" "}
          with FastAPI, React and a pure-Python text engine.
        </p>
        <a className="link" href="https://github.com/ahmedabbas52233-a11y/Documind-AI" target="_blank" rel="noopener noreferrer">
          Source code on GitHub
        </a>
      </div>
    </footer>
  );
}
