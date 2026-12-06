# PROJECT SENTINEL — Autonomous Infrastructure Monitoring & Incident Response Command Centre

**Project Sentinel** is an AI-powered self-healing infrastructure monitoring and incident response command centre for Docker-based microservices instrumented with **OpenTelemetry** and backed by a multi-agent investigation pipeline powered by a shared local **Gemma** reasoning model.

---

## 1. Project Overview

This repository contains the **production React + TypeScript frontend** for Project Sentinel. All dashboards, charts, incident dossiers, AI investigation workspaces, dependency maps, and recovery workflows connect directly to the **FastAPI REST API** (`VITE_API_BASE_URL`) and **WebSocket event stream** (`VITE_WS_URL`).

---

## 2. Operational Cycle

```
OBSERVE  →  DETECT  →  INVESTIGATE  →  UNDERSTAND  →  RECOVER  →  VERIFY
```

1. **OBSERVE**: Live OpenTelemetry metrics, structured logs, trace spans, and Docker container stats.
2. **DETECT**: Real-time anomaly detection and active incident ingestion.
3. **INVESTIGATE**: 5 specialized investigation agents analyzing telemetry in parallel and sequentially.
4. **UNDERSTAND**: Evidence correlation and root-cause synthesis via the backend's shared local Gemma runtime.
5. **RECOVER**: Allowlisted, risk-scored recovery actions gated by human authorization.
6. **VERIFY**: Automated post-recovery SLO verification before incident closure.

---

## 3. Architecture Overview

```mermaid
flowchart LR
  subgraph DockerInfra["Docker Infrastructure"]
    AppSvcs["Microservices + OTel SDK"]
    OTelCol["OpenTelemetry Collector"]
    AppSvcs --> OTelCol
  end

  subgraph Backend["Sentinel FastAPI Backend"]
    API["FastAPI REST (/api/v1)"]
    WS["WebSocket Stream (/ws)"]
    Agents["5 Investigation Agents"]
    Gemma["Local Gemma Runtime"]
    SafeExec["Allowlisted Recovery Executor"]
    OTelCol --> API
    OTelCol --> Agents
    Agents <--> Gemma
    API --> SafeExec
  end

  subgraph Frontend["Sentinel Frontend (Frontend/)"]
    UI["React 18 + Tailwind Command Centre"]
    TQ["TanStack Query + Axios"]
    ZS["Zustand Store"]
    UI <--> TQ
    UI <--> ZS
    TQ <-->|"REST API"| API
    ZS <-->|"Real-time Events"| WS
  end
```

---

## 4. Environment Configuration

Copy `.env.example` to `.env.local` inside `Frontend/` and adjust if your FastAPI backend runs on a different host/port:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_WS_URL=ws://localhost:8000/ws
```

Endpoints can also be updated at runtime from `/settings`.

---

## 5. Development & Build Commands

From `Frontend/`:

```powershell
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
npm.cmd install
npm.cmd run dev
```

TypeScript verification & production build:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd run preview
```

---

## 6. Backend API Contract (`VITE_API_BASE_URL`)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Backend liveness probe |
| `GET` | `/telemetry/overview` | `OverviewSummary` KPIs & AI operational summary |
| `GET` | `/telemetry/metrics?service=` | `MetricPoint[]` time-series telemetry |
| `GET` | `/telemetry/logs?service=` | `LogEntry[]` structured OpenTelemetry logs |
| `GET` | `/telemetry/traces?service=` | `Trace[]` distributed trace spans |
| `GET` | `/services` | `Service[]` monitored services |
| `GET` | `/services/:serviceId` | `Service` detail |
| `GET` | `/infrastructure/containers` | `Container[]` Docker runtime telemetry |
| `GET` | `/incidents` | `Incident[]` active & recent incidents |
| `GET` | `/incidents/:incidentId` | `Incident` full dossier |
| `GET` | `/investigation/workspace` | `{ agents, pipelineStages, diagnosis }` |
| `POST` | `/investigation/run` | Trigger investigation pipeline (`{ incident_id? }`) |
| `GET` | `/recovery/actions` | `RecoveryAction[]` staged & executed actions |
| `POST` | `/recovery/actions/:id/approve` | Authorize allowlisted `action_key` |
| `POST` | `/recovery/actions/:id/reject` | Reject action with audit reason |
| `POST` | `/recovery/actions/:id/execute` | Execute authorized allowlisted action |
| `GET` | `/history/incidents` | `IncidentHistoryRecord[]` archived incident history |

---

## 7. WebSocket Event Contract (`VITE_WS_URL`)

Expected JSON frame format:

```json
{
  "type": "incident.created",
  "timestamp": "2026-12-05T16:20:00Z",
  "payload": {}
}
```

Handled event types:
`incident.created`, `incident.updated`, `telemetry.updated`, `agent.progress`, `investigation.completed`, `recovery.started`, `recovery.completed`, `recovery.failed`, `verification.completed`.

---

## 8. Recovery Safety Model

- **No arbitrary shell execution**: Only predefined backend `actionKey` identifiers are transmitted.
- **Human-in-the-loop approval**: Sensitive actions require confirmation via `ConfirmDialog` before execution.
- **Immutable audit trail**: Backend-recorded audit entries and post-recovery verification checks are displayed in `/recovery`.
