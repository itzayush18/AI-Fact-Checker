"use client";

import { useState, useRef, useCallback, useEffect } from "react";

// ===================================================================
//  TYPES
// ===================================================================
interface Claim {
  id: number;
  claim: string;
  verdict: "VERIFIED" | "MISLEADING" | "FALSE" | "UNVERIFIABLE";
  confidence: number;
  explanation: string;
  sources: string[];
  category: string;
  severity: "low" | "medium" | "high";
}

// DFS graph node
interface GraphNode {
  id: string;          // "root" | "c1" | "c2" ...
  label: string;
  type: "root" | "claim" | "source";
  verdict?: Claim["verdict"];
  claimIdx?: number;
  x: number;
  y: number;
  level: number;
}

interface GraphEdge { from: string; to: string; }

type DFSNodeState = "unvisited" | "stacked" | "current" | "visited";

interface DFSState {
  nodeStates: Record<string, DFSNodeState>;
  stack: string[];   // LIFO stack
  visitedOrder: Array<{ id: string; label: string; verdict?: string; level: number }>;
  currentStep: number;
  totalSteps: number;
  done: boolean;
}

// ===================================================================
//  CONSTANTS
// ===================================================================
const VERDICT_ICONS: Record<string, string> = {
  VERIFIED: "✓", MISLEADING: "⚠", FALSE: "✗", UNVERIFIABLE: "?",
};

const SAMPLE_TEXTS = [
  {
    label: "🌍 Climate",
    text: `The Earth's temperature has risen by 1.1°C since the pre-industrial era, primarily driven by human greenhouse gas emissions. The Arctic is warming four times faster than the global average. Scientists predict sea levels will rise by 2 meters by 2100 if emissions continue unchecked. Renewable energy now accounts for 90% of new electricity capacity worldwide. The Paris Agreement, signed by 196 countries in 2015, aims to limit warming to 1.5°C above pre-industrial levels.`,
  },
  {
    label: "🏥 Health",
    text: `Drinking 8 glasses of water per day is scientifically proven to prevent cancer. Vaccines cause autism in 1 in 100 children, according to redacted CDC studies. The human body replaces all its cells every 7 years. Coffee consumption is linked to a 20% reduced risk of Alzheimer's disease. The COVID-19 vaccines have been approved by the FDA and have shown 95% efficacy in preventing severe illness.`,
  },
  {
    label: "🚀 Tech",
    text: `OpenAI was founded in 2015 as a non-profit organization. ChatGPT reached 100 million users in just 2 months, making it the fastest-growing app in history. Apple's iPhone was first released in 2007. Google's headquarters is located in Mountain View, California. Bitcoin was created in 2008 by a person or group using the pseudonym Satoshi Nakamoto, and there will only ever be 21 million bitcoins in existence.`,
  },
  {
    label: "📰 Politics",
    text: `The United States has the world's largest economy by GDP. China surpassed the US in total manufacturing output in 2010. The US spends more on military than the next 10 countries combined. Unemployment in the US reached a record low of 3.4% in January 2023. The national debt of the United States exceeded $33 trillion in 2023.`,
  },
];

// ===================================================================
//  HELPERS
// ===================================================================
function extractJSON(text: string): Claim[] | null {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) return null;
  try { return JSON.parse(match[0]); } catch { return null; }
}

function calcTrustScore(claims: Claim[]): number {
  if (!claims.length) return 0;
  const w = { VERIFIED: 100, MISLEADING: 40, FALSE: 0, UNVERIFIABLE: 60 };
  return Math.round(claims.reduce((s, c) => s + (w[c.verdict] ?? 50), 0) / claims.length);
}

function getTrustMeta(score: number) {
  if (score >= 80) return { label: "High Credibility",  color: "var(--verified)" };
  if (score >= 60) return { label: "Moderate Credibility", color: "var(--misleading)" };
  if (score >= 40) return { label: "Low Credibility",   color: "var(--misleading)" };
  return { label: "Very Low Credibility", color: "var(--false)" };
}

// ===================================================================
//  DFS GRAPH BUILDER
// ===================================================================
function buildGraph(claims: Claim[]): { nodes: GraphNode[]; edges: GraphEdge[]; adj: Record<string, string[]> } {
  const W = 680, H = 340;
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const adj: Record<string, string[]> = {};

  // Root node
  const root: GraphNode = { id: "root", label: "DOC", type: "root", x: W / 2, y: 56, level: 0 };
  nodes.push(root);
  adj["root"] = [];

  // Claim nodes — spread in rows by category groups
  const categories = Array.from(new Set(claims.map(c => c.category || "Other")));
  const catGroups: Record<string, Claim[]> = {};
  categories.forEach(cat => { catGroups[cat] = claims.filter(c => (c.category || "Other") === cat); });

  let colIdx = 0;
  const totalCols = claims.length;
  // If only 1 claim, center it at W/2. Else distribute across W-80.
  const xOffset = totalCols === 1 ? (W / 2) - 40 : 40;
  const xStep = totalCols > 1 ? (W - 80) / (totalCols - 1) : 0;

  claims.forEach((claim, cIdx) => {
    const cid = `c${claim.id}`;
    const x = xOffset + (cIdx * xStep);
    const y = 140;
    nodes.push({ id: cid, label: `C${claim.id}`, type: "claim", verdict: claim.verdict, claimIdx: cIdx, x, y, level: 1 });
    adj[cid] = [];

    // Edges: root → claim
    edges.push({ from: "root", to: cid });
    adj["root"].push(cid);

    // Source nodes for each claim
    if (claim.sources && claim.sources.length > 0) {
      const sCount = Math.min(claim.sources.length, 4); 
      for (let sIdx = 0; sIdx < sCount; sIdx++) {
        const sid = `s${claim.id}-${sIdx}`;
        // Spread sources horizontally around the claim
        const sx = x + (sIdx - (sCount - 1) / 2) * 50;
        const sy = 240;
        nodes.push({ id: sid, label: `S`, type: "source", x: sx, y: sy, level: 2 });
        adj[sid] = [];
        
        // Edge: claim → source
        edges.push({ from: cid, to: sid });
        adj[cid].push(sid);
      }
    }
  });

  // Additional edges: connect claims within same category (L2 connections)
  categories.forEach(cat => {
    const group = catGroups[cat];
    for (let i = 0; i < group.length - 1; i++) {
      const a = `c${group[i].id}`;
      const b = `c${group[i + 1].id}`;
      edges.push({ from: a, to: b });
      adj[a].push(b);
      adj[b].push(a);
    }
  });

  return { nodes, edges, adj };
}

// ===================================================================
//  DFS ALGORITHM (iterative, explicit stack = LIFO)
//  Each step = the node being popped + updated state snapshot
// ===================================================================
function runDFS(adj: Record<string, string[]>, nodes: GraphNode[]) {
  type Step = {
    current: string;
    stack: string[];    // remaining stack after pop
    visited: Set<string>;
    visitedOrder: Array<{ id: string; label: string; verdict?: string; level: number }>;
  };

  const steps: Step[] = [];
  const visited = new Set<string>();
  const stack: string[] = ["root"];  // push root

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  while (stack.length > 0) {
    const curr = stack.pop()!;   // pop from top (LIFO)

    if (visited.has(curr)) continue;   // skip already-visited
    visited.add(curr);

    // Push unvisited neighbours in reverse so left-most is explored first
    const neighbours = (adj[curr] || []).filter(n => !visited.has(n));
    [...neighbours].reverse().forEach(nb => stack.push(nb));

    steps.push({
      current: curr,
      stack: [...stack],
      visited: new Set(visited),
      visitedOrder: [...visited].map(id => {
        const nd = nodeMap.get(id)!;
        return { id, label: nd.label, verdict: nd.verdict, level: nd.level };
      }),
    });
  }

  return steps;
}

// ===================================================================
//  SUB-COMPONENTS
// ===================================================================

function ConfidenceBar({ confidence, verdict }: { confidence: number; verdict: string }) {
  return (
    <div className="confidence-section">
      <span className="confidence-label">Confidence</span>
      <div className="confidence-bar-bg">
        <div className="confidence-bar-fill" style={{ width: `${confidence}%` }} />
      </div>
      <span className="confidence-value">{confidence}%</span>
    </div>
  );
}

function ClaimCard({ claim, index }: { claim: Claim; index: number }) {
  return (
    <div className={`claim-card ${claim.verdict}`} style={{ animationDelay: `${index * 0.08}s` }}>
      <div className="claim-card-header">
        <div className="claim-number">#{claim.id}</div>
        <div className="claim-meta">
          <div className="claim-badges">
            <span className={`verdict-badge ${claim.verdict}`}>
              {VERDICT_ICONS[claim.verdict]} {claim.verdict}
            </span>
            {claim.category && <span className="category-badge">{claim.category}</span>}
            {claim.severity && (
              <span className={`severity-badge ${claim.severity}`}>
                {claim.severity === "high" ? "🔴" : claim.severity === "medium" ? "🟡" : "🟢"} {claim.severity}
              </span>
            )}
          </div>
        </div>
      </div>
      <p className="claim-text">{claim.claim}</p>
      <p className="claim-explanation">{claim.explanation}</p>
      <div className="claim-footer">
        <ConfidenceBar confidence={claim.confidence} verdict={claim.verdict} />
        {claim.sources?.length > 0 && (
          <div className="sources-section">
            <span className="sources-label">Sources:</span>
            {claim.sources.slice(0, 3).map((s, i) => <span key={i} className="source-chip">{s}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCards({ claims }: { claims: Claim[] }) {
  const c = {
    VERIFIED:     claims.filter(x => x.verdict === "VERIFIED").length,
    MISLEADING:   claims.filter(x => x.verdict === "MISLEADING").length,
    FALSE:        claims.filter(x => x.verdict === "FALSE").length,
    UNVERIFIABLE: claims.filter(x => x.verdict === "UNVERIFIABLE").length,
  };
  return (
    <div className="summary-grid">
      {[
        { cls: "total",       icon: "🔎", num: claims.length, label: "Claims Found" },
        { cls: "verified",    icon: "✅", num: c.VERIFIED,     label: "Verified" },
        { cls: "misleading",  icon: "⚠️", num: c.MISLEADING,   label: "Misleading" },
        { cls: "false",       icon: "❌", num: c.FALSE,         label: "False" },
        { cls: "unverifiable",icon: "🔍", num: c.UNVERIFIABLE,  label: "Unverifiable" },
      ].map(s => (
        <div key={s.cls} className={`summary-card ${s.cls}`}>
          <span className="summary-icon">{s.icon}</span>
          <div className="summary-number">{s.num}</div>
          <div className="summary-label">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

function TrustMeter({ claims }: { claims: Claim[] }) {
  const score = calcTrustScore(claims);
  const { label } = getTrustMeta(score);
  return (
    <div className="trust-meter-section">
      <div className="trust-header">
        <span className="trust-label">🛡️ Overall Trust Score
          <span style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 400, marginLeft: 8 }}>— {label}</span>
        </span>
        <span className="trust-score">{score}/100</span>
      </div>
      <div className="trust-bar-container">
        <div className="trust-bar-fill" style={{ width: `${score}%` }} />
      </div>
      <div className="trust-labels">
        <span className="trust-label-text">Unreliable</span>
        <span className="trust-label-text">Moderate</span>
        <span className="trust-label-text">Highly Credible</span>
      </div>
    </div>
  );
}

// ===================================================================
//  DFS VISUALIZER COMPONENT
// ===================================================================
function DFSVisualizer({ claims }: { claims: Claim[] }) {
  const { nodes, edges, adj } = buildGraph(claims);
  const dfsSteps = runDFS(adj, nodes);

  const [stepIdx,   setStepIdx]   = useState(-1);  // -1 = not started
  const [running,   setRunning]   = useState(false);
  const [speed,     setSpeed]     = useState(800);  // ms per step
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Derive display state from current step
  const displayState = useCallback((): DFSState => {
    if (stepIdx < 0) {
      const init: Record<string, DFSNodeState> = {};
      nodes.forEach(n => { init[n.id] = n.id === "root" ? "stacked" : "unvisited"; });
      return { nodeStates: init, stack: ["root"], visitedOrder: [], currentStep: 0, totalSteps: dfsSteps.length, done: false };
    }
    const step = dfsSteps[stepIdx];
    const states: Record<string, DFSNodeState> = {};
    nodes.forEach(n => {
      if (step.current === n.id) states[n.id] = "current";
      else if (step.visited.has(n.id)) states[n.id] = "visited";
      else if (step.stack.includes(n.id)) states[n.id] = "stacked";
      else states[n.id] = "unvisited";
    });
    return {
      nodeStates: states,
      stack: step.stack,
      visitedOrder: step.visitedOrder,
      currentStep: stepIdx + 1,
      totalSteps: dfsSteps.length,
      done: stepIdx === dfsSteps.length - 1,
    };
  }, [stepIdx, nodes, dfsSteps]);

  const state = displayState();
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const stopInterval = () => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  };

  const handleStart = () => {
    if (state.done) { setStepIdx(-1); setRunning(false); return; }
    setRunning(true);
    intervalRef.current = setInterval(() => {
      setStepIdx(prev => {
        const next = prev + 1;
        if (next >= dfsSteps.length - 1) {
          stopInterval();
          setRunning(false);
          return dfsSteps.length - 1;
        }
        return next;
      });
    }, speed);
  };

  const handlePause = () => { stopInterval(); setRunning(false); };
  const handleReset = () => { stopInterval(); setRunning(false); setStepIdx(-1); };
  const handleStep  = () => { if (stepIdx < dfsSteps.length - 1) setStepIdx(p => p + 1); };

  useEffect(() => { return () => stopInterval(); }, []);

  // DFS pseudocode — highlighted lines based on step state
  const codeLines: Array<{ text: string; hl: boolean }> = [
    { text: `<span class="cm">// Claim Relationship Graph DFS</span>`, hl: false },
    { text: `<span class="kw">function</span> <span class="fn">dfs</span>(graph, root) {`, hl: false },
    { text: `  visited = <span class="kw">new</span> <span class="fn">Set</span>()`, hl: false },
    { text: `  stack   = [root]  <span class="cm">// ← push root (LIFO)</span>`, hl: stepIdx === -1 },
    { text: `  <span class="kw">while</span> (stack.length > 0) {`, hl: false },
    { text: `    node = stack.<span class="fn">pop</span>()   <span class="cm">// ← pop from top</span>`, hl: stepIdx >= 0 && !state.done },
    { text: `    <span class="kw">if</span> (visited.<span class="fn">has</span>(node)) <span class="kw">continue</span>`, hl: false },
    { text: `    visited.<span class="fn">add</span>(node)`, hl: stepIdx >= 0 && !state.done },
    { text: `    <span class="kw">for</span> (nb <span class="kw">of</span> graph[node].<span class="fn">reverse</span>()) {`, hl: false },
    { text: `      <span class="kw">if</span> (!visited.<span class="fn">has</span>(nb))`, hl: false },
    { text: `        stack.<span class="fn">push</span>(nb)  <span class="cm">// ← push neighbour</span>`, hl: stepIdx >= 0 && !state.done },
    { text: `    }`, hl: false },
    { text: `  }`, hl: false },
    { text: `}`, hl: false },
  ];

  return (
    <div className="bfs-section">
      {/* Header */}
      <div className="bfs-section-title">
        <span>🌐 DFS Claim Graph Explorer</span>
        <span className="bfs-chip">Algorithm</span>
      </div>
      <p className="bfs-subtitle">
        The <strong>Depth-First Search</strong> algorithm traverses the claim relationship graph by going
        as deep as possible along each branch before backtracking — using an explicit <strong>stack (LIFO)</strong>.
        Starting from the root document node, DFS dives into each claim path fully before exploring siblings.
      </p>

      {/* Stats */}
      <div className="bfs-stats-row" style={{ marginBottom: 24 }}>
        {[
          { num: nodes.length - 1,          lbl: "Claim Nodes" },
          { num: edges.length,              lbl: "Graph Edges" },
          { num: dfsSteps.length,           lbl: "DFS Steps" },
          { num: state.currentStep,         lbl: "Steps Done" },
          { num: state.visitedOrder.length, lbl: "Visited" },
          { num: state.stack.length,        lbl: "In Stack" },
        ].map(s => (
          <div key={s.lbl} className="bfs-stat-chip">
            <div className="bfs-stat-num">{s.num}</div>
            <div className="bfs-stat-lbl">{s.lbl}</div>
          </div>
        ))}
      </div>

      {/* Progress */}
      <div className="bfs-progress-bar">
        <div className="bfs-progress-fill" style={{ width: `${(state.currentStep / state.totalSteps) * 100}%` }} />
      </div>

      {/* Controls */}
      <div className="bfs-controls">
        {!running ? (
          <button className="bfs-btn bfs-btn-primary" onClick={handleStart}>
            {stepIdx === -1 ? "▶ Start DFS" : state.done ? "↺ Restart" : "▶ Resume"}
          </button>
        ) : (
          <button className="bfs-btn bfs-btn-primary" onClick={handlePause}>⏸ Pause</button>
        )}
        <button className="bfs-btn bfs-btn-secondary" onClick={handleStep} disabled={running || state.done}>
          ⏭ Next Step
        </button>
        <button className="bfs-btn bfs-btn-secondary" onClick={handleReset}>↺ Reset</button>
        <select
          className="bfs-speed-select"
          value={speed}
          onChange={e => setSpeed(Number(e.target.value))}
        >
          <option value={1500}>🐢 Slow (1.5s)</option>
          <option value={800}>🚶 Normal (0.8s)</option>
          <option value={400}>🏃 Fast (0.4s)</option>
          <option value={150}>⚡ Very Fast (0.15s)</option>
        </select>
      </div>

      {/* Main graph area + right panel */}
      <div className="bfs-graph-area">
        {/* SVG Graph */}
        <div className="bfs-svg-wrapper">
          <svg className="bfs-svg" viewBox={`0 0 680 340`} preserveAspectRatio="xMidYMid meet">
            {/* Edges */}
            {edges.map((e, i) => {
              const from = nodeMap.get(e.from)!;
              const to   = nodeMap.get(e.to)!;
              const isActive =
                state.nodeStates[e.from] === "current" || state.nodeStates[e.to] === "current" ||
                (state.nodeStates[e.from] === "visited" && state.nodeStates[e.to] === "visited");
              return (
                <line
                  key={i}
                  x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                  className={`bfs-edge ${isActive ? "active" : ""}`}
                  strokeDasharray={isActive ? undefined : "5 4"}
                  opacity={isActive ? 1 : 0.45}
                />
              );
            })}

            {/* Level labels */}
            <text x={14} y={60}  className="bfs-level-badge" style={{ fill: "var(--accent-primary)" }}>L0</text>
            <text x={14} y={190} className="bfs-level-badge">L1</text>

            {/* Nodes */}
            {nodes.map(node => {
              const ns = state.nodeStates[node.id] || "unvisited";
              const verdict = node.verdict || "";
              const r = node.type === "root" ? 30 : 26;
              return (
                <g key={node.id}>
                  <circle
                    cx={node.x} cy={node.y} r={r}
                    className={`bfs-node-circle ${node.type === "root" ? "root" : ""} ${ns} ${verdict}`}
                  />
                  <text
                    x={node.x} y={node.y}
                    className={`bfs-node-label ${node.type === "root" ? "root-label" : ""}`}
                  >
                    {node.label}
                  </text>
                  {/* verdict icon under */}
                  {node.type === "claim" && ns !== "unvisited" && (
                    <text x={node.x} y={node.y + 14} style={{ fontSize: 9, textAnchor: "middle", dominantBaseline: "central", fill: "var(--text-secondary)" }}>
                      {VERDICT_ICONS[verdict] || ""}
                    </text>
                  )}
                  {/* source label if type is source */}
                  {node.type === "source" && (
                     <text x={node.x} y={node.y + 14} style={{ fontSize: 9, textAnchor: "middle", dominantBaseline: "central", fill: "var(--text-secondary)" }}>
                       SRC
                     </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Legend overlay */}
          <div style={{ position: "absolute", bottom: 12, left: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[
              { cls: "root",    color: "var(--accent-primary)",  label: "Document" },
              { cls: "claim",   color: "var(--accent-secondary)",label: "Claim" },
              { cls: "source",  color: "var(--accent-cyan)",     label: "Source" },
              { cls: "stacked", color: "var(--misleading)",      label: "In Stack" },
              { cls: "visited", color: "var(--accent-emerald)",  label: "Visited" },
            ].map(l => (
              <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "var(--text-muted)" }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: l.color, opacity: .8 }} />
                {l.label}
              </div>
            ))}
          </div>
        </div>

        {/* Right info panel */}
        <div className="bfs-info-panel">
          {/* Stack */}
          <div className="bfs-queue-card">
            <div className="bfs-panel-title">
              <span>📚</span> DFS Stack (LIFO)
            </div>
            <div className="bfs-queue-items">
              {state.stack.length > 0 ? (
                [...state.stack].reverse().map((id, i) => (  // show top of stack first
                  <div key={`${id}-${i}`} className="bfs-queue-item">
                    {i === 0 ? "← top  " : ""}{nodeMap.get(id)?.label ?? id}
                  </div>
                ))
              ) : (
                <span className="bfs-empty-state">{state.done ? "Stack empty — DFS complete ✓" : "Stack not started"}</span>
              )}
            </div>
          </div>

          {/* Visited order */}
          <div className="bfs-visited-card">
            <div className="bfs-panel-title">
              <span>✅</span> DFS Traversal Order
            </div>
            <div className="bfs-visited-steps">
              {state.visitedOrder.length === 0 ? (
                <span className="bfs-empty-state">Press Start DFS to begin traversal</span>
              ) : (
                state.visitedOrder.map((v, i) => (
                  <div key={v.id} className="bfs-visited-step">
                    <div className="bfs-step-order">{i + 1}</div>
                    <div className="bfs-step-node">{v.label}</div>
                    {v.verdict ? (
                      <span className={`bfs-step-badge ${v.verdict}`}>{VERDICT_ICONS[v.verdict]}</span>
                    ) : (
                      <span className="bfs-step-badge root">ROOT</span>
                    )}
                    <span className="bfs-step-level">L{v.level}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>



      {/* Explanation callout */}
      <div style={{
        marginTop: 20, padding: "16px 20px",
        background: "var(--bg-secondary)", border: "1.5px solid var(--border-subtle)",
        borderRadius: 16, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.7,
      }}>
        <strong style={{ color: "var(--text-primary)" }}>🔬 How DFS is applied here:</strong> Each claim extracted becomes a <strong>node</strong> in a graph.
        Starting from the root document node, DFS dives into each claim path fully before exploring siblings.
        It follows the connection from the Document to a Claim, and then immediately deeper into that Claim's primary evidence (Source nodes) before returning to the next claim.
        The explicit <strong>LIFO stack</strong> drives the traversal.
      </div>
    </div>
  );
}

// ===================================================================
//  MAIN PAGE
// ===================================================================
export default function Home() {
  const [inputText, setInputText] = useState("");
  const [claims,    setClaims]    = useState<Claim[]>([]);
  const [loading,   setLoading]   = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [analyzed,  setAnalyzed]  = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const handleAnalyze = useCallback(async () => {
    if (!inputText.trim() || loading) return;
    setClaims([]); setError(null); setAnalyzed(false); setLoading(true); setStreaming(false);

    abortRef.current = new AbortController();
    try {
      const res = await fetch("/api/fact-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: inputText }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Server error"); }

      setLoading(false); setStreaming(true);
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let acc = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          const parsed = extractJSON(acc);
          if (parsed?.length) setClaims(parsed);
        }
      }

      const final = extractJSON(acc);
      if (final?.length) { setClaims(final); setAnalyzed(true); }
      else setError("The AI did not return a parseable result. Please try again.");
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false); setStreaming(false);
    }
  }, [inputText, loading]);

  const handleClear = () => {
    setClaims([]); setInputText(""); setError(null); setAnalyzed(false);
    abortRef.current?.abort();
  };

  const wordCount = inputText.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="app-container">
      <div className="bg-grid" />
      <div className="bg-orb bg-orb-1" />
      <div className="bg-orb bg-orb-2" />
      <div className="bg-orb bg-orb-3" />

      <div className="main-content">
        {/* ── HEADER ── */}
        <header className="header">
          <div className="header-badge">
            <span className="header-badge-dot" />
            Powered by DFS Graph Algorithm · Real-Time Fact Checking
          </div>
          <h1>Truth<span>Lens</span></h1>
          <p>
            Paste any article, speech, or social media post — TruthLens extracts factual claims,
            rates them with sources, and maps them as a <strong>graph explored depth-first using DFS</strong> for fully transparent fact-checking.
          </p>
          <div className="header-stats">
            {[
              { val: "DFS",  lbl: "Core Algorithm" },
              { val: "3-8",  lbl: "Claims Extracted" },
              { val: "4",    lbl: "Verdict Types" },
              { val: "100%", lbl: "Transparent" },
            ].map(s => (
              <div key={s.lbl} className="stat-item">
                <span className="stat-value">{s.val}</span>
                <span className="stat-label">{s.lbl}</span>
              </div>
            ))}
          </div>
        </header>

        {/* ── INPUT ── */}
        <section className="input-section">
          <div className="input-header">
            <span className="input-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14,2 14,8 20,8" />
              </svg>
              Paste Your Content
            </span>
            <span className="char-count">{wordCount} words · {inputText.length} chars</span>
          </div>

          <textarea
            id="content-input"
            className="text-area"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder={`Paste an article, tweet, speech, or news post…\n\nExample: "The Earth's temperature has risen by 2°C since the industrial revolution and scientists predict complete Arctic ice loss by 2030…"`}
            rows={8}
            disabled={loading || streaming}
          />

          <div className="sample-buttons">
            <span style={{ fontSize: 12, color: "var(--text-muted)", alignSelf: "center", marginRight: 4 }}>Try a sample:</span>
            {SAMPLE_TEXTS.map(s => (
              <button key={s.label} className="sample-btn" onClick={() => { setInputText(s.text); setClaims([]); setError(null); setAnalyzed(false); }} disabled={loading || streaming}>
                {s.label}
              </button>
            ))}
          </div>

          <div className="input-footer">
            <div className="input-hints">
              {[
                { dot: "var(--accent-emerald)", label: "Articles & Blogs" },
                { dot: "var(--accent-cyan)",    label: "Speeches" },
                { dot: "var(--accent-amber)",   label: "Social Media" },
              ].map(h => (
                <div key={h.label} className="hint-chip">
                  <span className="hint-chip-dot" style={{ background: h.dot }} />
                  <span>{h.label}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              {(inputText || claims.length > 0) && (
                <button id="clear-btn" className="clear-btn" onClick={handleClear}>Clear</button>
              )}
              <button
                id="analyze-btn"
                className="analyze-btn"
                onClick={handleAnalyze}
                disabled={!inputText.trim() || loading || streaming}
              >
                {loading || streaming ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                         style={{ animation: "spin 1s linear infinite" }}>
                      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                    </svg>
                    {loading ? "Connecting…" : "Analyzing…"}
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    Fact-Check Now
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* ── LOADING ── */}
        {loading && (
          <div className="loading-section">
            <div className="loading-spinner">
              <div className="spinner-ring spinner-ring-1" />
              <div className="spinner-ring spinner-ring-2" />
              <div className="spinner-ring spinner-ring-3" />
            </div>
            <div className="loading-text">Processing your text<span className="loading-dots"><span /><span /><span /></span></div>
            <div className="loading-subtext">Extracting claims • Building claim graph • Preparing DFS traversal</div>
          </div>
        )}

        {streaming && claims.length === 0 && (
          <div className="loading-section">
            <div className="loading-spinner">
              <div className="spinner-ring spinner-ring-1" />
              <div className="spinner-ring spinner-ring-2" />
              <div className="spinner-ring spinner-ring-3" />
            </div>
            <div className="loading-text">Analyzing claims<span className="loading-dots"><span /><span /><span /></span></div>
            <div className="loading-subtext">Fact-checking • Assigning verdicts • Building DFS claim graph</div>
          </div>
        )}

        {/* ── ERROR ── */}
        {error && (
          <div className="error-card">
            <span className="error-icon">⚠️</span>
            <div className="error-title">Analysis Failed</div>
            <div className="error-message">{error}</div>
          </div>
        )}

        {/* ── RESULTS ── */}
        {claims.length > 0 && (
          <section id="results-section">
            <div className="results-header">
              <div className="results-title">
                📊 Fact-Check Results
                {streaming && <div className="streaming-indicator"><div className="streaming-dot" />Live</div>}
              </div>
              <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{claims.length} claim{claims.length !== 1 ? "s" : ""} analyzed</div>
            </div>

            <SummaryCards claims={claims} />
            <TrustMeter claims={claims} />

            <div className="claims-list">
              {claims.map((claim, i) => <ClaimCard key={claim.id} claim={claim} index={i} />)}
            </div>

            {/* ── DFS SECTION — only shown when analysis complete ── */}
            {analyzed && <DFSVisualizer claims={claims} />}
          </section>
        )}

        {/* ── HOW IT WORKS (empty state) ── */}
        {!analyzed && !loading && !streaming && claims.length === 0 && (
          <section className="how-it-works">
            <h2 className="section-title">How TruthLens Works</h2>
            <p className="section-subtitle">Claim extraction + DFS graph traversal — four steps to transparent fact-checking</p>

            <div className="steps-grid">
              {[
                { icon: "📋", bg: "rgba(99,102,241,.1)",  color: "var(--accent-primary)",   step: "01", title: "Paste Content",       desc: "Drop any article, tweet, or speech. The system parses it and prepares it for claim extraction." },
                { icon: "🔎", bg: "rgba(139,92,246,.1)",  color: "var(--accent-secondary)", step: "02", title: "Claim Extraction",    desc: "3-8 specific factual claims are identified and tagged with category (Science, Politics, Health…) and severity." },
                { icon: "✅", bg: "rgba(8,145,178,.1)",   color: "var(--accent-cyan)",      step: "03", title: "Verdict & Sources",   desc: "Each claim is rated Verified, Misleading, False, or Unverifiable with a confidence score and reference sources." },
                { icon: "🌐", bg: "rgba(5,150,105,.1)",   color: "var(--accent-emerald)",   step: "04", title: "DFS Graph Traversal", desc: "Claims become nodes. DFS dives deep along each path using a LIFO stack — exploring one evidence thread fully before backtracking." },
              ].map(s => (
                <div key={s.step} className="step-card">
                  <div className="step-icon-wrap" style={{ background: s.bg }}>{s.icon}</div>
                  <div className="step-number" style={{ color: s.color }}>Step {s.step}</div>
                  <div className="step-title">{s.title}</div>
                  <div className="step-desc">{s.desc}</div>
                </div>
              ))}
            </div>

            {/* Verdict legend */}
            <div style={{
              display: "flex", justifyContent: "center", gap: 24, flexWrap: "wrap",
              padding: 24, background: "var(--bg-card)", border: "1.5px solid var(--border-subtle)",
              borderRadius: 20, boxShadow: "var(--shadow-sm)",
            }}>
              {[
                { icon: "✅", color: "var(--verified)",     label: "VERIFIED",     desc: "Factually accurate" },
                { icon: "⚠️", color: "var(--misleading)",   label: "MISLEADING",   desc: "Partially true or misleading framing" },
                { icon: "❌", color: "var(--false)",        label: "FALSE",        desc: "Factually incorrect" },
                { icon: "🔍", color: "var(--unverifiable)", label: "UNVERIFIABLE", desc: "Cannot be confirmed" },
              ].map(v => (
                <div key={v.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 22 }}>{v.icon}</span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: v.color }}>{v.label}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{v.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── FOOTER ── */}
        <footer className="footer">
          <div className="footer-logo">🔎 TruthLens</div>
          <div className="footer-text" style={{ marginBottom: "20px" }}>
            Built on <strong>Depth-First Search (DFS)</strong> Graph Algorithm
            {" · "}Claim Graph Traversal · For informational use only — always verify with primary sources
          </div>
          <div className="footer-credits">
            <p style={{ fontWeight: 800, fontSize: "14px", color: "var(--text-primary)", marginBottom: "12px" }}>Made by:</p>
            <ul style={{ listStyle: "none", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "24px", fontSize: "13px", color: "var(--text-secondary)" }}>
              <li><strong>Ayush Kumar Sharma</strong> (RA2411003011922)</li>
              <li><strong>Daksh Gupta</strong> (RA2411003011921)</li>
              <li><strong>Ayush Kesarwani</strong> (RA2411003011931)</li>
            </ul>
          </div>
        </footer>
      </div>
    </div>
  );
}
