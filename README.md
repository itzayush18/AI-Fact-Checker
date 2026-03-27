# 🕵️‍♂️ TruthLens: AI-Powered Factual Integrity

**TruthLens** is a state-of-the-art fact-checking dashboard that uses advanced Large Language Models (LLMs) and graph-based algorithms to bring transparency to information. By analyzing claims, assigning granular verdicts, and visualizing research paths using **Depth-First Search (DFS)**, TruthLens helps users distinguish facts from misinformation in real-time.

![TruthLens Preview](./public/truth_lens_preview.png)

## 🌟 Key Features

### 🔍 Real-Time Claim Extraction
Paste any article, social media post, or speech. TruthLens extracts exactly 5-8 key factual claims using the **NVIDIA Qwen-3.5-122B** model, identifying the core of any message instantly.

### 🧠 DFS Claim Graph Explorer
Unlike basic fact-checkers, TruthLens treats claims and their evidence as nodes in a graph.
- **Algorithm**: Depth-First Search (DFS) with an explicit LIFO stack.
- **Traversal**: Dives deep into primary evidence (Source nodes) for every claim before backtracking.
- **Interactive Visualizer**: Step through the algorithm at your own pace (🐢 Slow to ⚡ Turbo) to see how the AI connects claims to facts.

### 🛡️ Overall Trust Score
Get an at-a-glance credibility rating (0-100) based on the weighted verdicts of all extracted claims.
- **High Credibility (80+)**: Research-backed, verified content.
- **Moderate (40-80)**: Mixed or misleading context.
- **Low (<40)**: Predominantly false or unverifiable claims.

### 📊 Nuanced Verdicts & Confidence
Every claim is rated with building blocks of truth:
- **VERIFIED ✓**: Confirmed by reputable sources.
- **MISLEADING ⚠**: Contains partial truth or lacks context.
- **FALSE ✗**: Factually incorrect.
- **UNVERIFIABLE ?**: Source-deficient or speculative.
- **Confidence Bar**: Shows the AI's certainty (0-100%) for every verdict.

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js 18+**
- **NVIDIA API Key** (from [NVIDIA NIM](https://build.nvidia.com/))

### 2. Setup
Clone the repository and install dependencies:
```bash
git clone https://github.com/your-username/ai-fact-checker.git
cd ai-fact-checker
npm install
```

### 3. Environment Variables
Create a `.env` file in the root directory:
```env
NVIDIA_API_KEY=your_nvidia_api_key_here
```

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to start your first fact-check.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 15+](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **AI Engine**: [NVIDIA Qwen-3.5-122B](https://build.nvidia.com/) (via NIM API)
- **Styling**: Premium Vanilla CSS (Custom Design System with Glassmorphism)
- **Visualization**: SVG-based Graph Visualizer with DFS Engine
- **State**: React Hooks (`useState`, `useCallback`, `useRef`, `useEffect`)

---

## 🔬 How the DFS Algorithm Works

The core of TruthLens' transparency is its **Depth-First Search (DFS)** implementation for graph traversal.

```javascript
function runDFS(adj, root) {
  const stack = [root]; // LIFO
  const visited = new Set();
  
  while (stack.length > 0) {
    const node = stack.pop();
    if (visited.has(node)) continue;
    visited.add(node);
    
    // Dive into neighbors (sources) before siblings (other claims)
    const neighbors = adj[node];
    neighbors.reverse().forEach(nb => stack.push(nb));
  }
}
```

This ensures that the "research path" for every claim is explored to its full depth (the source level) before the next claim is analyzed, mirroring an investigative journalist's workflow.

---

## 📄 License
This project is for educational and research purposes. Use responsibly.

---

*Wowed by TruthLens? Join the fight against misinformation!*
