"use client";

import { useState, useEffect } from "react";

export default function Dashboard() {
  const [stats, setStats] = useState({
    totalChecks: 124,
    verifiedRate: 68,
    misleading: 24,
    falseClaims: 12,
    avgConfidence: 89,
    deepDives: 45
  });

  return (
    <div className="app-container">
      <div className="bg-grid" />
      <div className="main-content">
        <header className="header">
          <div className="header-badge">Deep Analytics Dashboard</div>
          <h1>System <span>Insights</span></h1>
          <p>Comprehensive overview of fact-checking operations and claim graph metrics.</p>
        </header>

        <section className="summary-grid">
          {[
            { label: "Total Fact Checks", value: stats.totalChecks, icon: "🔍", color: "var(--accent-primary)" },
            { label: "Verified Claims", value: `${stats.verifiedRate}%`, icon: "✅", color: "var(--verified)" },
            { label: "DFS Deep Dives", value: stats.deepDives, icon: "🌐", color: "var(--accent-secondary)" },
            { label: "Avg Confidence", value: `${stats.avgConfidence}%`, icon: "📊", color: "var(--accent-cyan)" },
          ].map(s => (
            <div key={s.label} className="summary-card" style={{ "--card-accent": s.color } as any}>
              <span className="summary-icon">{s.icon}</span>
              <div className="summary-number">{s.value}</div>
              <div className="summary-label">{s.label}</div>
            </div>
          ))}
        </section>

        <section className="bfs-section">
          <div className="bfs-section-title">📈 Traversal Depth Trends</div>
          <p className="bfs-subtitle">Analysis of LIFO stack depth across different claim categories.</p>
          
          <div style={{ padding: "40px", textAlign: "center", background: "var(--bg-secondary)", borderRadius: "20px", border: "1.5px dashed var(--border-default)" }}>
            <div style={{ fontSize: "14px", color: "var(--text-muted)" }}>
              Detailed chart data will populate as more claims are processed in the current session.
            </div>
          </div>
        </section>

        <section className="claims-list" style={{ marginTop: "40px" }}>
            <h3 style={{ marginBottom: "20px" }}>Recent High-Intensity Dives</h3>
            {[
                { title: "Climate Change Projections 2050", date: "2 mins ago", depth: 12, result: "VERIFIED" },
                { title: "Economic Policy Analysis", date: "15 mins ago", depth: 8, result: "MISLEADING" },
                { title: "New Mars Mission Claims", date: "1 hour ago", depth: 15, result: "VERIFIED" }
            ].map((d, i) => (
                <div key={i} className={`claim-card ${d.result}`} style={{ padding: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                            <div style={{ fontWeight: 800, fontSize: "16px" }}>{d.title}</div>
                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>{d.date} • Depth: {d.depth} levels</div>
                        </div>
                        <span className={`verdict-badge ${d.result}`}>{d.result}</span>
                    </div>
                </div>
            ))}
        </section>
      </div>
    </div>
  );
}
