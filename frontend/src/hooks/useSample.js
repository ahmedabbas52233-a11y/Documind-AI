import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createSampleDocument, errorMessage } from "../api/documents";

/** Loads the built-in sample report and opens its analysis. */
export function useSample() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const openSample = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await createSampleDocument();
      navigate("/analysis", { state: { documentId: data.document_id, filename: data.filename } });
    } catch (err) {
      setError(errorMessage(err, "The sample report could not be loaded. Try again in a moment."));
    } finally {
      setLoading(false);
    }
  };

  return { openSample, loading, error };
}
