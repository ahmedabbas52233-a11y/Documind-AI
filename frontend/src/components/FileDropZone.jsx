import React, { useCallback, useRef, useState } from "react";
import { FileText, Loader2, X } from "lucide-react";
import apiClient from "../api/client";
import { errorMessage } from "../api/documents";

const ALLOWED = ["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/webp"];
const MAX_BYTES = 4 * 1024 * 1024; // matches the server limit on Vercel's free tier
const size = (b) => (b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);

export default function FileDropZone({ onUploaded, onError }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);

  const choose = useCallback(
    (f) => {
      onError(null);
      if (!ALLOWED.includes(f.type)) return onError("Documind reads PDF, PNG, JPG and WEBP files. Choose one of those.");
      if (f.size > MAX_BYTES) return onError(`That file is ${size(f.size)}. Files can be up to 4 MB.`);
      setFile(f);
    },
    [onError],
  );

  const clear = () => {
    setFile(null);
    onError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const upload = async () => {
    const form = new FormData();
    form.append("file", file);
    setProgress(0);
    try {
      const { data } = await apiClient.post("/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)),
      });
      onUploaded(data);
    } catch (err) {
      onError(errorMessage(err, "The file could not be read. Try a text-based PDF."));
      setProgress(null);
    }
  };

  if (file) {
    const busy = progress !== null;
    return (
      <div className="sheet p-5">
        <div className="flex items-center gap-3">
          <FileText size={22} className="shrink-0 text-graphite" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold" title={file.name}>{file.name}</p>
            <p className="text-sm text-graphite">{size(file.size)}</p>
          </div>
          {!busy && (
            <button type="button" onClick={clear} className="rounded-md p-1.5 text-graphite hover:text-ink" aria-label={`Remove ${file.name}`}>
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {busy ? (
          <div className="mt-5" aria-live="polite">
            <div className="mb-2 flex justify-between text-sm text-graphite">
              <span className="flex items-center gap-2">
                <Loader2 size={14} className="spin" aria-hidden="true" />
                {progress < 100 ? "Uploading" : "Reading the text"}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
              <div className="h-full bg-pencil transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : (
          <button type="button" className="btn mt-5 w-full" onClick={upload}>Analyse this document</button>
        )}
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Choose a document, or drop one here"
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0]);
      }}
      className={`cursor-pointer rounded-sm border-2 border-dashed px-6 py-14 text-center transition-colors ${
        dragging ? "border-pencil bg-pencil/5" : "border-ink/25 bg-sheet hover:border-ink/50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => e.target.files[0] && choose(e.target.files[0])}
      />
      <p className="font-serif text-xl">{dragging ? "Drop it here" : "Drop a PDF here, or click to choose one"}</p>
      <p className="mt-2 text-sm text-graphite">PDF works best. Photos of pages (PNG, JPG, WEBP) also work. Up to 4 MB.</p>
    </div>
  );
}
