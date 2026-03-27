"use client";

import { useState, useCallback } from "react";

export default function BiasAnalyzer() {
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAnalyze = useCallback(async () => {
    if (!inputText.trim() || loading) return;
    setLoading(true); setError(null); setAnalysis(null);

    try {
      const res = await fetch("/api/bias-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: inputText }),
      });

      if (!res.ok) throw new Error("Analysis failed");
      const data = await res.json();
      setAnalysis(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [inputText, loading]);

  return (
    <div className="app-container">
      <div className="bg-grid" />
      <div className="main-content">
        <header className="header">
          <div className="header-badge">Deep Linguistic Analysis</div>
          <h1>Bias <span>Analyzer</span></h1>
          <p>Uncover framing, loaded language, and ideological lean using deep AI models.</p>
        </header>

        <section className="input-section">
          <textarea
            className="text-area"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Paste editorial content or news reports here to uncover deep-seated bias..."
            rows={8}
            disabled={loading}
          />
          <div style={{ marginTop: "20px", textAlign: "right" }}>
            <button className="analyze-btn" onClick={handleAnalyze} disabled={loading || !inputText.trim()}>
              {loading ? "Analyzing Frames..." : "Perform Deep Bias Check"}
            </button>
          </div>
        </section>

        {error && <div className="error-card">{error}</div>}

        {analysis && (
          <section className="bfs-section">
            <div className="bfs-section-title">Analysis Graph Insight: {analysis.lean} Lean</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
              <div className="summary-card" style={{ "--card-accent": "var(--accent-primary)" } as any}>
                 <div className="summary-number">{analysis.biasScore}%</div>
                 <div className="summary-label">Bias intensity score</div>
              </div>
              <div className="summary-card" style={{ "--card-accent": "var(--accent-cyan)" } as any}>
                 <div className="summary-number">{analysis.sentiment}</div>
                 <div className="summary-label">Emotional Sentiment</div>
              </div>
            </div>

            <div style={{ marginTop: "32px", padding: "24px", background: "var(--bg-secondary)", borderRadius: "20px" }}>
              <div style={{ fontWeight: 800, marginBottom: "12px", color: "var(--text-primary)" }}>Framing Analysis:</div>
              <p style={{ fontSize: "14px", color: "var(--text-secondary)" }}>{analysis.framingAnalysis}</p>
            </div>

            <div style={{ marginTop: "24px" }}>
              <div style={{ fontWeight: 800, marginBottom: "12px", color: "var(--text-primary)" }}>Key Findings:</div>
              <ul style={{ paddingLeft: "20px", color: "var(--text-secondary)", fontSize: "14px" }}>
                {analysis.keyFindings.map((f: string, i: number) => <li key={i}>{f}</li>)}
              </ul>
            </div>

            <div style={{ marginTop: "24px" }}>
              <div style={{ fontWeight: 800, marginBottom: "12px", color: "var(--text-primary)" }}>Loaded Words Detected:</div>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {analysis.loadedWords.map((w: string, i: number) => (
                  <span key={i} className="source-chip" style={{ background: "var(--false-bg)", color: "var(--false)", borderColor: "var(--false-border)" }}>{w}</span>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
