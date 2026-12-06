from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Project Sentinel Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _now_iso(offset_minutes: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(minutes=offset_minutes)).isoformat()


SERVICES: list[dict[str, Any]] = [
    {
        "id": "svc-api-gateway",
        "name": "api-gateway",
        "status": "healthy",
        "environment": "production",
        "version": "v2.14.0",
        "cpuPercent": 32.4,
        "memoryPercent": 48.1,
        "latencyMs": 24,
        "errorRate": 0.12,
        "requestsPerSec": 1420,
        "uptime": "99.98%",
        "dependencies": ["auth-service", "billing-service", "telemetry-collector"],
        "lastChecked": _now_iso(-1),
    },
    {
        "id": "svc-auth",
        "name": "auth-service",
        "status": "healthy",
        "environment": "production",
        "version": "v1.9.3",
        "cpuPercent": 19.8,
        "memoryPercent": 41.0,
        "latencyMs": 18,
        "errorRate": 0.05,
        "requestsPerSec": 680,
        "uptime": "99.99%",
        "dependencies": ["postgres-primary", "redis-session"],
        "lastChecked": _now_iso(-1),
    },
    {
        "id": "svc-billing",
        "name": "billing-service",
        "status": "degraded",
        "environment": "production",
        "version": "v3.2.1",
        "cpuPercent": 78.6,
        "memoryPercent": 82.3,
        "latencyMs": 312,
        "errorRate": 2.84,
        "requestsPerSec": 215,
        "uptime": "99.41%",
        "dependencies": ["postgres-primary", "stripe-webhook-worker"],
        "lastChecked": _now_iso(0),
    },
    {
        "id": "svc-telemetry",
        "name": "telemetry-collector",
        "status": "healthy",
        "environment": "production",
        "version": "v1.4.0",
        "cpuPercent": 44.2,
        "memoryPercent": 56.7,
        "latencyMs": 12,
        "errorRate": 0.02,
        "requestsPerSec": 3200,
        "uptime": "99.97%",
        "dependencies": ["timescaledb"],
        "lastChecked": _now_iso(-1),
    },
]

CONTAINERS: list[dict[str, Any]] = [
    {
        "id": "ctr-01",
        "name": "sentinel-api-gateway-1",
        "image": "sentinel/api-gateway:2.14.0",
        "service": "api-gateway",
        "state": "running",
        "health": "healthy",
        "cpuPercent": 32.4,
        "memoryMb": 512,
        "memoryLimitMb": 1024,
        "restarts": 0,
        "uptime": "14d 6h",
    },
    {
        "id": "ctr-02",
        "name": "sentinel-billing-1",
        "image": "sentinel/billing-service:3.2.1",
        "service": "billing-service",
        "state": "running",
        "health": "degraded",
        "cpuPercent": 78.6,
        "memoryMb": 1680,
        "memoryLimitMb": 2048,
        "restarts": 2,
        "uptime": "2h 14m",
    },
    {
        "id": "ctr-03",
        "name": "sentinel-auth-1",
        "image": "sentinel/auth-service:1.9.3",
        "service": "auth-service",
        "state": "running",
        "health": "healthy",
        "cpuPercent": 19.8,
        "memoryMb": 420,
        "memoryLimitMb": 1024,
        "restarts": 0,
        "uptime": "14d 6h",
    },
]

INCIDENTS: list[dict[str, Any]] = [
    {
        "id": "INC-2026-041",
        "title": "Elevated P99 latency & connection pool saturation on billing-service",
        "service": "billing-service",
        "severity": "high",
        "status": "investigating",
        "createdAt": _now_iso(-18),
        "updatedAt": _now_iso(-1),
        "summary": "Connection pool exhaustion detected on postgres-primary causing 312ms P99 latency.",
        "rootCause": "Long-running invoice reconciliation queries holding DB connections.",
        "affectedEndpoints": ["/api/v1/billing/invoices", "/api/v1/billing/webhooks"],
    }
]

RECOVERY_ACTIONS: list[dict[str, Any]] = [
    {
        "id": "REC-001",
        "incidentId": "INC-2026-041",
        "service": "billing-service",
        "actionKey": "restart_billing_pool",
        "title": "Recycle billing-service DB connection pool",
        "description": "Gracefully drain and recycle idle/stuck PostgreSQL connections.",
        "status": "pending_approval",
        "riskLevel": "low",
        "confidence": 0.91,
        "createdAt": _now_iso(-10),
    }
]


@app.get("/api/v1/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "service": "sentinel-backend", "timestamp": _now_iso()}


@app.get("/api/v1/provider/status")
def provider_status(refresh: bool = False) -> dict[str, Any]:
    return {
        "provider": "AdaptionLabs Neural Engine 2",
        "status": "operational",
        "mode": "embedded",
        "latencyMs": 42,
        "refreshed": refresh,
        "lastChecked": _now_iso(),
    }


@app.get("/api/v1/infrastructure/host")
def host_health() -> dict[str, Any]:
    return {
        "hostname": "sentinel-render-node-01",
        "cpuCores": 4,
        "cpuPercent": 43.8,
        "memoryTotalGb": 8.0,
        "memoryUsedGb": 4.6,
        "diskTotalGb": 64.0,
        "diskUsedGb": 21.4,
        "dbStatus": "connected",
        "uptimeSeconds": 1234567,
    }


@app.get("/api/v1/infrastructure/containers")
def containers() -> list[dict[str, Any]]:
    return CONTAINERS


@app.get("/api/v1/services")
def list_services() -> list[dict[str, Any]]:
    return SERVICES


@app.get("/api/v1/services/{service_id}")
def get_service(service_id: str) -> dict[str, Any]:
    for svc in SERVICES:
        if svc["id"] == service_id or svc["name"] == service_id:
            return svc
    return SERVICES[0]


@app.get("/api/v1/incidents")
def list_incidents() -> list[dict[str, Any]]:
    return INCIDENTS


@app.get("/api/v1/incidents/{incident_id}")
def get_incident(incident_id: str) -> dict[str, Any]:
    for inc in INCIDENTS:
        if inc["id"] == incident_id:
            return inc
    return INCIDENTS[0]


@app.get("/api/v1/telemetry/overview")
def telemetry_overview() -> dict[str, Any]:
    return {
        "totalServices": len(SERVICES),
        "healthyServices": sum(1 for s in SERVICES if s["status"] == "healthy"),
        "degradedServices": sum(1 for s in SERVICES if s["status"] == "degraded"),
        "activeIncidents": len(INCIDENTS),
        "avgLatencyMs": 91.5,
        "errorRatePercent": 0.76,
        "requestsPerSec": 5515,
        "pendingRecoveries": sum(1 for r in RECOVERY_ACTIONS if r["status"] == "pending_approval"),
    }


@app.get("/api/v1/telemetry/metrics")
def telemetry_metrics(service: str | None = None) -> list[dict[str, Any]]:
    points = []
    for i in range(12):
        points.append(
            {
                "timestamp": _now_iso(-(11 - i) * 5),
                "service": service or "all",
                "cpuPercent": 35 + (i % 5) * 6,
                "memoryPercent": 52 + (i % 4) * 4,
                "latencyMs": 45 + (i % 6) * 18,
                "errorRate": round(0.2 + (i % 3) * 0.35, 2),
                "requestsPerSec": 4800 + i * 95,
            }
        )
    return points


@app.get("/api/v1/telemetry/logs")
def telemetry_logs(service: str | None = None) -> list[dict[str, Any]]:
    logs = [
        {
            "id": "log-1",
            "timestamp": _now_iso(-4),
            "level": "WARN",
            "service": "billing-service",
            "message": "PostgreSQL connection pool utilization at 92% (46/50 active)",
            "traceId": "tr-98ab12cd",
        },
        {
            "id": "log-2",
            "timestamp": _now_iso(-2),
            "level": "INFO",
            "service": "api-gateway",
            "message": "Health check passed for downstream auth-service (18ms)",
            "traceId": "tr-44ef90aa",
        },
        {
            "id": "log-3",
            "timestamp": _now_iso(-1),
            "level": "ERROR",
            "service": "billing-service",
            "message": "Timeout waiting for connection from pool after 3000ms",
            "traceId": "tr-77bc31de",
        },
    ]
    if service:
        return [l for l in logs if l["service"] == service]
    return logs


@app.get("/api/v1/telemetry/traces")
def telemetry_traces(service: str | None = None) -> list[dict[str, Any]]:
    traces = [
        {
            "traceId": "tr-77bc31de",
            "service": "billing-service",
            "operation": "POST /api/v1/billing/invoices",
            "durationMs": 312,
            "status": "error",
            "timestamp": _now_iso(-1),
            "spans": 6,
        },
        {
            "traceId": "tr-44ef90aa",
            "service": "api-gateway",
            "operation": "GET /api/v1/auth/session",
            "durationMs": 18,
            "status": "ok",
            "timestamp": _now_iso(-2),
            "spans": 3,
        },
    ]
    if service:
        return [t for t in traces if t["service"] == service]
    return traces


@app.get("/api/v1/recovery/actions")
def recovery_actions() -> list[dict[str, Any]]:
    return RECOVERY_ACTIONS


@app.post("/api/v1/recovery/actions/{action_id}/approve")
def approve_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["status"] = "approved"
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/reject")
def reject_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["status"] = "rejected"
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/execute")
def execute_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["status"] = "executed"
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/verify")
def verify_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["status"] = "verified"
            return act
    return RECOVERY_ACTIONS[0]


@app.get("/api/v1/monitoring/summary")
def monitoring_summary() -> dict[str, Any]:
    return {
        "status": "active",
        "monitoredServices": len(SERVICES),
        "activeDetections": 1,
        "lastScanAt": _now_iso(0),
        "anomalyScore": 0.64,
    }


@app.get("/api/v1/monitoring/detections")
def monitoring_detections(limit: int = 30) -> list[dict[str, Any]]:
    return [
        {
            "id": "DET-101",
            "service": "billing-service",
            "metric": "latency_p99_ms",
            "value": 312,
            "threshold": 150,
            "severity": "high",
            "detectedAt": _now_iso(-15),
        }
    ][:limit]


@app.get("/api/v1/monitoring/dependencies")
def monitoring_dependencies() -> dict[str, Any]:
    return {
        "nodes": [{"id": s["name"], "status": s["status"]} for s in SERVICES],
        "edges": [
            {"source": "api-gateway", "target": "auth-service"},
            {"source": "api-gateway", "target": "billing-service"},
            {"source": "api-gateway", "target": "telemetry-collector"},
        ],
    }


@app.get("/api/v1/monitoring/evidence/{incident_id}")
def monitoring_evidence(incident_id: str) -> dict[str, Any]:
    return {
        "incidentId": incident_id,
        "collectedAt": _now_iso(-5),
        "signals": ["latency_p99_ms > 150", "db_pool_utilization > 90%"],
    }


@app.get("/api/v1/monitoring/config")
def monitoring_config() -> dict[str, Any]:
    return {
        "scanIntervalSeconds": 15,
        "autoInvestigate": True,
        "autoRecoverLowRisk": False,
        "anomalyThreshold": 0.75,
    }


@app.put("/api/v1/monitoring/config")
def update_monitoring_config(updates: dict[str, Any]) -> dict[str, Any]:
    cfg = monitoring_config()
    cfg.update(updates)
    return cfg


@app.post("/api/v1/monitoring/services/register")
def register_service(payload: dict[str, Any]) -> dict[str, str]:
    return {"registered": payload.get("service_name", "unknown")}


@app.get("/api/v1/investigation/workspace")
def investigation_workspace() -> dict[str, Any]:
    return {
        "agents": [
            {"id": "agent-triage", "name": "Triage Agent", "status": "completed", "progress": 100},
            {"id": "agent-root-cause", "name": "Root Cause Agent", "status": "completed", "progress": 100},
            {"id": "agent-remediation", "name": "Remediation Planner", "status": "idle", "progress": 100},
        ],
        "pipelineStages": [
            {"stage": "Telemetry Ingestion", "status": "completed"},
            {"stage": "Anomaly Correlation", "status": "completed"},
            {"stage": "Root Cause Synthesis", "status": "completed"},
            {"stage": "Recovery Proposal", "status": "ready"},
        ],
        "diagnosis": {
            "incidentId": "INC-2026-041",
            "summary": "DB connection pool saturation on billing-service.",
            "confidence": 0.91,
            "recommendedAction": "Recycle billing-service DB connection pool",
        },
    }


@app.post("/api/v1/investigation/run")
def run_investigation(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    return {"accepted": True, "message": "Investigation completed successfully."}


@app.get("/api/v1/history/incidents")
def history_incidents() -> list[dict[str, Any]]:
    return [
        {
            "id": "INC-2026-039",
            "title": "Redis eviction spike on auth-service",
            "service": "auth-service",
            "severity": "medium",
            "outcome": "resolved",
            "resolvedAt": _now_iso(-1440),
            "mttrMinutes": 8,
        }
    ]


@app.get("/api/v1/memory/outcomes")
def memory_outcomes() -> list[dict[str, Any]]:
    return [
        {
            "id": "MEM-014",
            "incidentId": "INC-2026-039",
            "actionKey": "flush_stale_sessions",
            "success": True,
            "confidenceGain": 0.08,
            "recordedAt": _now_iso(-1430),
        }
    ]


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        await websocket.send_json({"type": "connected", "timestamp": _now_iso()})
        while True:
            await asyncio.sleep(15)
            await websocket.send_json(
                {
                    "type": "heartbeat",
                    "timestamp": _now_iso(),
                    "activeIncidents": len(INCIDENTS),
                }
            )
    except WebSocketDisconnect:
        pass
