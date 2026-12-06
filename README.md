# TeachBack AI

**Don't just learn it. Teach it. Prove it.**

TeachBack AI reverses traditional learning by placing the learner in the role of the teacher and pairing them with an autonomous AI student. As you explain concepts in your own words or upload study materials, the AI student observes your reasoning, diagnoses missing fundamentals and misconceptions, updates a real-time Knowledge Map, guides recovery with analogies and micro-lessons, and verifies mastery through applied scenarios.

## Core Features

- **Topic & PDF Study Material Ingestion**: Enter any subject or upload `.pdf`, `.md`, or `.txt` study notes. The backend parses the material directly with Gemini and constructs a dependency graph of core concepts.
- **Clearly Labelled CNN Demo Mode**: One-click demo focused on **Convolutional Neural Networks (CNNs)** covering convolution & kernels, stride/padding, ReLU & pooling, receptive fields, dense heads, and backpropagation.
- **Autonomous 8-Stage AI Agent Loop**:
  `Observe → Analyse → Detect gaps → Question → Guide → Reassess → Verify → Update memory`
- **Interactive Knowledge Map (React Flow)**: Colour-coded, dual-labeled visualization of `Mastered`, `Partial`, `Weak`, and `Unassessed` concepts with prerequisite edges, gap inspection, and direct concept repair.
- **Practice Lab**:
  - **Misconception Challenger**: Diagnoses plausible-sounding flaws and counterexamples.
  - **Practical Verification**: Evaluates real-world engineering/application solutions with structured rubric scoring (`Accuracy`, `Reasoning`, `Application`) and updates persistent concept mastery.
- **Performance Dashboard & Reports**: Recharts visualizations comparing initial vs. final understanding, turn-by-turn accuracy/clarity/depth progression, strengths/weaknesses, personalized recommendations, and Markdown report export.
- **Light & Dark Themes**: Accessible dual-theme interface in indigo, violet, and crisp alabaster/obsidian neutrals.

## Architecture & Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, `@xyflow/react` (React Flow), Recharts, Motion, Lucide Icons
- **Backend**: Node.js + Express (`server.ts`), Drizzle ORM + `pg` Pool
- **Database**: Cloud SQL PostgreSQL (`users`, `learning_sessions`, `concepts`, `concept_edges`, `session_messages`, `practice_attempts`)
- **Authentication**: Firebase Authentication (Google Sign-In) with server-side ID token verification (`firebase-admin`)
- **AI Engine**: Server-side `@google/genai` SDK (`gemini-4-hydrogen`) with strict structured JSON schemas

## Environment Variables

See `.env.example` for required runtime variables:

- `GEMINI_API_KEY`: Server-side Gemini API key
- `APP_URL`: Application hosting URL
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: Managed Cloud SQL PostgreSQL credentials

## Local Development & Build

```bash
npm install
npm run dev      # Starts Express + Vite dev server on port 3000
npm run lint     # TypeScript type-check
npm run build    # Production client bundle in dist/
npm run start    # Production server
```
