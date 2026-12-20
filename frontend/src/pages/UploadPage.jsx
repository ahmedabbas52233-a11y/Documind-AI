import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import FileDropZone from "../components/FileDropZone";
import { useAuth } from "../contexts/AuthContext";
import { useSample } from "../hooks/useSample";

export default function UploadPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const sample = useSample();
  const [error, setError] = useState(null);

  const onUploaded = (data) =>
    navigate("/analysis", { state: { documentId: data.document_id, filename: data.filename } });

  return (
    <main id="main-content" className="wrap max-w-2xl py-14">
      <h1 className="text-4xl">Analyse a document</h1>
      <p className="mt-3 text-graphite">
        Reports, contracts, letters and notes all work. The text stays on Documind's server and is never sent to a paid AI service.
      </p>

      <div className="mt-8">
        <FileDropZone onUploaded={onUploaded} onError={setError} />
      </div>

      {(error || sample.error) && (
        <p role="alert" className="mt-4 border-l-2 border-pen pl-3 text-[15px] text-pen">{error || sample.error}</p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-graphite">
        <span>No document to hand?</span>
        <button type="button" className="link inline-flex items-center gap-2" onClick={sample.openSample} disabled={sample.loading}>
          {sample.loading && <Loader2 size={14} className="spin" aria-hidden="true" />}
          Use the sample report
        </button>
      </div>

      {!isAuthenticated && (
        <p className="mt-10 border-t border-rule pt-6 text-[15px] text-graphite">
          You are not signed in, so this analysis won't be saved.{" "}
          <Link to="/register" className="link">Create an account</Link> to keep a list of your documents.
        </p>
      )}
    </main>
  );
}
