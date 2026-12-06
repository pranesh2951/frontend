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


def _metric_points(base_cpu: float = 38.0, base_mem: float = 54.0, base_lat: float = 42.0) -> list[dict[str, Any]]:
    points: list[dict[str, Any]] = []
    for i in range(12):
        ts = datetime.now(timezone.utc) - timedelta(minutes=(11 - i) * 5)
        points.append(
            {
                "timestamp": ts.isoformat(),
                "label": ts.strftime("%H:%M"),
                "cpuPercent": round(base_cpu + (i % 5) * 4.2, 1),
                "memoryPercent": round(base_mem + (i % 4) * 3.1, 1),
                "latencyMs": round(base_lat + (i % 6) * 14.5, 1),
                "errorRatePercent": round(0.2 + (i % 3) * 0.35, 2),
                "requestRateRps": 1200 + i * 85,
                "incidentCount": 1 if i >= 8 else 0,
            }
        )
    return points


SERVICES: list[dict[str, Any]] = [
    {
        "id": "svc-api-gateway",
        "name": "api-gateway",
        "version": "v2.14.0",
        "environment": "production",
        "health": "healthy",
        "availabilityPercent": 99.98,
        "requestRateRps": 1420,
        "latencyP50Ms": 14,
        "latencyP95Ms": 24,
        "latencyP99Ms": 41,
        "errorRatePercent": 0.12,
        "cpuPercent": 32.4,
        "memoryPercent": 48.1,
        "dependencies": ["auth-service", "billing-service", "telemetry-collector"],
        "dependents": [],
        "containerIds": ["ctr-01"],
        "endpoints": [
            {"method": "GET", "path": "/api/v1/auth/session", "avgLatencyMs": 18, "errorRatePercent": 0.04},
            {"method": "POST", "path": "/api/v1/billing/invoices", "avgLatencyMs": 210, "errorRatePercent": 1.15},
        ],
        "lastHeartbeat": _now_iso(-1),
        "dataClassification": "LIVE",
        "telemetryOrigin": "opentelemetry",
        "lastObservedAt": _now_iso(-1),
    },
    {
        "id": "svc-auth",
        "name": "auth-service",
        "version": "v1.9.3",
        "environment": "production",
        "health": "healthy",
        "availabilityPercent": 99.99,
        "requestRateRps": 680,
        "latencyP50Ms": 11,
        "latencyP95Ms": 18,
        "latencyP99Ms": 29,
        "errorRatePercent": 0.05,
        "cpuPercent": 19.8,
        "memoryPercent": 41.0,
        "dependencies": ["postgres-primary", "redis-session"],
        "dependents": ["api-gateway"],
        "containerIds": ["ctr-03"],
        "endpoints": [
            {"method": "POST", "path": "/oauth/token", "avgLatencyMs": 16, "errorRatePercent": 0.05},
        ],
        "lastHeartbeat": _now_iso(-1),
        "dataClassification": "LIVE",
        "telemetryOrigin": "opentelemetry",
        "lastObservedAt": _now_iso(-1),
    },
    {
        "id": "svc-billing",
        "name": "billing-service",
        "version": "v3.2.1",
        "environment": "production",
        "health": "degraded",
        "availabilityPercent": 99.41,
        "requestRateRps": 215,
        "latencyP50Ms": 95,
        "latencyP95Ms": 240,
        "latencyP99Ms": 312,
        "errorRatePercent": 2.84,
        "cpuPercent": 78.6,
        "memoryPercent": 82.3,
        "dependencies": ["postgres-primary", "stripe-webhook-worker"],
        "dependents": ["api-gateway"],
        "containerIds": ["ctr-02"],
        "endpoints": [
            {"method": "POST", "path": "/api/v1/billing/invoices", "avgLatencyMs": 312, "errorRatePercent": 2.84},
            {"method": "POST", "path": "/api/v1/billing/webhooks", "avgLatencyMs": 145, "errorRatePercent": 1.20},
        ],
        "lastHeartbeat": _now_iso(0),
        "dataClassification": "LIVE",
        "telemetryOrigin": "opentelemetry",
        "lastObservedAt": _now_iso(0),
    },
    {
        "id": "svc-telemetry",
        "name": "telemetry-collector",
        "version": "v1.4.0",
        "environment": "production",
        "health": "healthy",
        "availabilityPercent": 99.97,
        "requestRateRps": 3200,
        "latencyP50Ms": 7,
        "latencyP95Ms": 12,
        "latencyP99Ms": 21,
        "errorRatePercent": 0.02,
        "cpuPercent": 44.2,
        "memoryPercent": 56.7,
        "dependencies": ["timescaledb"],
        "dependents": ["api-gateway"],
        "containerIds": ["ctr-04"],
        "endpoints": [
            {"method": "POST", "path": "/v1/traces", "avgLatencyMs": 11, "errorRatePercent": 0.02},
        ],
        "lastHeartbeat": _now_iso(-1),
        "dataClassification": "LIVE",
        "telemetryOrigin": "opentelemetry",
        "lastObservedAt": _now_iso(-1),
    },
]

CONTAINERS: list[dict[str, Any]] = [
    {
        "id": "ctr-01",
        "shortId": "a1b2c3d4e5f6",
        "name": "sentinel-api-gateway-1",
        "image": "sentinel/api-gateway:2.14.0",
        "serviceId": "svc-api-gateway",
        "serviceName": "api-gateway",
        "status": "running",
        "health": "healthy",
        "cpuPercent": 32.4,
        "memoryUsageMb": 512,
        "memoryLimitMb": 1024,
        "networkRxMbps": 14.2,
        "networkTxMbps": 18.6,
        "restartCount": 0,
        "uptimeSeconds": 1231200,
        "hostNode": "sentinel-render-node-01",
        "ports": ["8080:8080"],
        "startedAt": _now_iso(-20160),
        "metricHistory": _metric_points(30.0, 46.0, 22.0),
        "dataClassification": "LIVE",
        "telemetryOrigin": "docker",
    },
    {
        "id": "ctr-02",
        "shortId": "f6e5d4c3b2a1",
        "name": "sentinel-billing-1",
        "image": "sentinel/billing-service:3.2.1",
        "serviceId": "svc-billing",
        "serviceName": "billing-service",
        "status": "degraded",
        "health": "degraded",
        "cpuPercent": 78.6,
        "memoryUsageMb": 1680,
        "memoryLimitMb": 2048,
        "networkRxMbps": 8.4,
        "networkTxMbps": 6.1,
        "restartCount": 2,
        "uptimeSeconds": 8040,
        "hostNode": "sentinel-render-node-01",
        "ports": ["8001:8001"],
        "startedAt": _now_iso(-134),
        "metricHistory": _metric_points(72.0, 78.0, 210.0),
        "dataClassification": "LIVE",
        "telemetryOrigin": "docker",
    },
    {
        "id": "ctr-03",
        "shortId": "998877665544",
        "name": "sentinel-auth-1",
        "image": "sentinel/auth-service:1.9.3",
        "serviceId": "svc-auth",
        "serviceName": "auth-service",
        "status": "running",
        "health": "healthy",
        "cpuPercent": 19.8,
        "memoryUsageMb": 420,
        "memoryLimitMb": 1024,
        "networkRxMbps": 5.1,
        "networkTxMbps": 4.9,
        "restartCount": 0,
        "uptimeSeconds": 1231200,
        "hostNode": "sentinel-render-node-01",
        "ports": ["8002:8002"],
        "startedAt": _now_iso(-20160),
        "metricHistory": _metric_points(18.0, 40.0, 16.0),
        "dataClassification": "LIVE",
        "telemetryOrigin": "docker",
    },
]

INCIDENTS: list[dict[str, Any]] = [
    {
        "id": "INC-2026-041",
        "title": "Elevated P99 latency & connection pool saturation on billing-service",
        "summary": "Connection pool exhaustion detected on postgres-primary causing 312ms P99 latency.",
        "affectedService": "billing-service",
        "impactedServices": ["billing-service", "api-gateway"],
        "severity": "high",
        "status": "investigating",
        "detectionTime": _now_iso(-18),
        "assignedPriority": "P2",
        "rootCauseStatus": "hypothesized",
        "detectionEvidence": [
            "billing-service latency_p99_ms spiked to 312ms (threshold: 150ms)",
            "PostgreSQL connection pool utilization reached 92% (46/50 active)",
            "Error rate on POST /api/v1/billing/invoices climbed to 2.84%",
        ],
        "metricsTimeline": _metric_points(70.0, 79.0, 195.0),
        "relatedLogIds": ["log-1", "log-3"],
        "relatedTraceIds": ["tr-77bc31de"],
        "affectedDependencies": ["postgres-primary", "stripe-webhook-worker"],
        "rootCauseAnalysis": "Long-running invoice reconciliation queries are holding PostgreSQL connections open, exhausting the billing-service pool.",
        "alternativeHypotheses": [
            {
                "id": "hyp-1",
                "title": "PostgreSQL connection pool exhaustion",
                "description": "Unbounded reconciliation queries saturating the 50-connection pool.",
                "confidencePercent": 91,
                "supportingSignals": ["db_pool_utilization > 90%", "pool wait timeout logs"],
            },
            {
                "id": "hyp-2",
                "title": "Upstream Stripe webhook retry storm",
                "description": "Elevated webhook retries increasing concurrent worker load.",
                "confidencePercent": 24,
                "supportingSignals": ["webhook_retry_count slightly elevated"],
                "ruledOutReason": "Webhook traffic volume remains within 1.1x baseline.",
            },
        ],
        "recoveryHistory": [
            {
                "id": "REC-001",
                "actionKey": "restart_billing_pool",
                "label": "Recycle billing-service DB connection pool",
                "status": "recommended",
                "timestamp": _now_iso(-10),
                "actor": "sentinel-remediation-planner",
            }
        ],
    }
]

RECOVERY_ACTIONS: list[dict[str, Any]] = [
    {
        "id": "REC-001",
        "incidentId": "INC-2026-041",
        "actionKey": "restart_billing_pool",
        "title": "Recycle billing-service DB connection pool",
        "description": "Gracefully drain and recycle idle/stuck PostgreSQL connections on billing-service.",
        "affectedServices": ["billing-service"],
        "targetContainer": "sentinel-billing-1",
        "riskClassification": "low",
        "authorizationStatus": "pending_review",
        "requiresHumanApproval": True,
        "executionStatus": "recommended",
        "parameters": {"service": "billing-service", "drainTimeoutSeconds": 15},
        "createdAt": _now_iso(-10),
        "approvalExpiresAt": _now_iso(50),
        "executionAttemptCount": 0,
        "auditTrail": [
            {
                "id": "aud-1",
                "timestamp": _now_iso(-10),
                "actor": "sentinel-remediation-planner",
                "event": "ACTION_PROPOSED",
                "detail": "Proposed allowlisted action restart_billing_pool with 91% confidence.",
            }
        ],
    }
]


@app.get("/api/v1/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "service": "sentinel-backend", "timestamp": _now_iso()}


@app.get("/api/v1/provider/status")
def provider_status(refresh: bool = False) -> dict[str, Any]:
    return {
        "provider_name": "AdaptionLabs Neural Engine 2",
        "configured": True,
        "healthy": True,
        "model_id": "gemma-3-27b-it",
        "base_url": "embedded://sentinel-local",
        "circuit_state": "CLOSED",
        "consecutive_failures": 0,
        "available_models": ["gemma-3-27b-it", "gemma-3-12b-it"],
        "gemma_models": ["gemma-3-27b-it", "gemma-3-12b-it"],
        "selected_model_accessible": True,
        "last_error": None,
        "checked_at": _now_iso(),
        "safety": {
            "recovery_global_disable": False,
            "require_human_approval": True,
            "simulation_mode": False,
        },
    }


@app.get("/api/v1/infrastructure/host")
def host_health() -> dict[str, Any]:
    return {
        "hostname": "sentinel-render-node-01",
        "os_system": "Linux",
        "os_release": "6.8.0-render",
        "cpu_count": 4,
        "load_1m": 1.42,
        "cpu_percent": 43.8,
        "memory_total_mb": 8192,
        "memory_used_mb": 4620,
        "memory_percent": 56.4,
        "disk_total_gb": 64.0,
        "disk_used_gb": 21.4,
        "disk_free_gb": 42.6,
        "disk_percent": 33.4,
        "database_healthy": True,
        "docker_socket_mounted": True,
        "data_classification": "LIVE",
        "telemetry_origin": "host-agent",
        "observed_at": _now_iso(),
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
        "healthyServices": sum(1 for s in SERVICES if s["health"] == "healthy"),
        "degradedServices": sum(1 for s in SERVICES if s["health"] == "degraded"),
        "criticalServices": sum(1 for s in SERVICES if s["health"] == "critical"),
        "activeIncidents": len(INCIDENTS),
        "avgApiLatencyMs": 91.5,
        "errorRatePercent": 0.76,
        "infraCpuPercent": 43.8,
        "infraMemoryPercent": 56.4,
        "aiOperationalSummary": "billing-service is experiencing elevated P99 latency (312ms) due to PostgreSQL connection pool saturation. Allowlisted pool-recycle action REC-001 is staged for operator approval.",
        "cycleStage": "RECOVER",
    }


@app.get("/api/v1/telemetry/metrics")
def telemetry_metrics(service: str | None = None) -> list[dict[str, Any]]:
    return _metric_points()


@app.get("/api/v1/telemetry/logs")
def telemetry_logs(service: str | None = None) -> list[dict[str, Any]]:
    logs = [
        {
            "id": "log-1",
            "timestamp": _now_iso(-4),
            "level": "WARN",
            "service": "billing-service",
            "containerName": "sentinel-billing-1",
            "traceId": "tr-98ab12cd",
            "spanId": "sp-001",
            "message": "PostgreSQL connection pool utilization at 92% (46/50 active)",
            "attributes": {"pool.active": 46, "pool.max": 50},
        },
        {
            "id": "log-2",
            "timestamp": _now_iso(-2),
            "level": "INFO",
            "service": "api-gateway",
            "containerName": "sentinel-api-gateway-1",
            "traceId": "tr-44ef90aa",
            "spanId": "sp-002",
            "message": "Health check passed for downstream auth-service (18ms)",
            "attributes": {"http.status_code": 200, "duration_ms": 18},
        },
        {
            "id": "log-3",
            "timestamp": _now_iso(-1),
            "level": "ERROR",
            "service": "billing-service",
            "containerName": "sentinel-billing-1",
            "traceId": "tr-77bc31de",
            "spanId": "sp-003",
            "message": "Timeout waiting for connection from pool after 3000ms",
            "attributes": {"db.system": "postgresql", "timeout_ms": 3000},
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
            "rootService": "api-gateway",
            "operation": "POST /api/v1/billing/invoices",
            "durationMs": 312,
            "status": "error",
            "spanCount": 3,
            "timestamp": _now_iso(-1),
            "spans": [
                {
                    "spanId": "sp-101",
                    "serviceName": "api-gateway",
                    "operation": "HTTP POST /api/v1/billing/invoices",
                    "durationMs": 312,
                    "startOffsetMs": 0,
                    "status": "error",
                },
                {
                    "spanId": "sp-102",
                    "parentSpanId": "sp-101",
                    "serviceName": "billing-service",
                    "operation": "invoice.reconcile",
                    "durationMs": 298,
                    "startOffsetMs": 10,
                    "status": "error",
                },
                {
                    "spanId": "sp-103",
                    "parentSpanId": "sp-102",
                    "serviceName": "postgres-primary",
                    "operation": "SELECT invoices FOR UPDATE",
                    "durationMs": 284,
                    "startOffsetMs": 18,
                    "status": "slow",
                },
            ],
        },
        {
            "traceId": "tr-44ef90aa",
            "rootService": "api-gateway",
            "operation": "GET /api/v1/auth/session",
            "durationMs": 18,
            "status": "ok",
            "spanCount": 2,
            "timestamp": _now_iso(-2),
            "spans": [
                {
                    "spanId": "sp-201",
                    "serviceName": "api-gateway",
                    "operation": "HTTP GET /api/v1/auth/session",
                    "durationMs": 18,
                    "startOffsetMs": 0,
                    "status": "ok",
                },
                {
                    "spanId": "sp-202",
                    "parentSpanId": "sp-201",
                    "serviceName": "auth-service",
                    "operation": "session.verify",
                    "durationMs": 11,
                    "startOffsetMs": 4,
                    "status": "ok",
                },
            ],
        },
    ]
    if service:
        return [t for t in traces if t["rootService"] == service]
    return traces


@app.get("/api/v1/recovery/actions")
def recovery_actions() -> list[dict[str, Any]]:
    return RECOVERY_ACTIONS


@app.post("/api/v1/recovery/actions/{action_id}/approve")
def approve_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["authorizationStatus"] = "authorized"
            act["executionStatus"] = "approved"
            act["auditTrail"].append(
                {
                    "id": f"aud-{len(act['auditTrail']) + 1}",
                    "timestamp": _now_iso(),
                    "actor": "operator",
                    "event": "APPROVED",
                    "detail": (payload or {}).get("comment", "Approved by operator"),
                }
            )
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/reject")
def reject_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["authorizationStatus"] = "rejected"
            act["executionStatus"] = "rejected"
            act["auditTrail"].append(
                {
                    "id": f"aud-{len(act['auditTrail']) + 1}",
                    "timestamp": _now_iso(),
                    "actor": "operator",
                    "event": "REJECTED",
                    "detail": (payload or {}).get("reason", "Rejected by operator"),
                }
            )
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/execute")
def execute_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["executionStatus"] = "succeeded"
            act["executedAt"] = _now_iso()
            act["executionAttemptCount"] = (act.get("executionAttemptCount") or 0) + 1
            act["auditTrail"].append(
                {
                    "id": f"aud-{len(act['auditTrail']) + 1}",
                    "timestamp": _now_iso(),
                    "actor": "sentinel-executor",
                    "event": "EXECUTED",
                    "detail": f"Executed {act['actionKey']} successfully.",
                }
            )
            return act
    return RECOVERY_ACTIONS[0]


@app.post("/api/v1/recovery/actions/{action_id}/verify")
def verify_recovery(action_id: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
    for act in RECOVERY_ACTIONS:
        if act["id"] == action_id:
            act["verificationResult"] = {
                "id": f"ver-{action_id}",
                "recoveryActionId": action_id,
                "status": "passed",
                "canonicalStatus": "RECOVERED",
                "checkedAt": _now_iso(),
                "latencyBeforeMs": 312,
                "latencyAfterMs": 38,
                "errorRateBeforePercent": 2.84,
                "errorRateAfterPercent": 0.11,
                "healthChecksPassed": True,
                "summary": "Latency and error rate returned to healthy baseline.",
                "evidenceNotes": ["P99 latency dropped from 312ms to 38ms"],
                "confirmedByBackend": True,
            }
            return act
    return RECOVERY_ACTIONS[0]


@app.get("/api/v1/monitoring/summary")
def monitoring_summary() -> dict[str, Any]:
    return {
        "overall_health": "degraded",
        "total_services": len(SERVICES),
        "healthy_services": sum(1 for s in SERVICES if s["health"] == "healthy"),
        "degraded_services": sum(1 for s in SERVICES if s["health"] == "degraded"),
        "critical_services": sum(1 for s in SERVICES if s["health"] == "critical"),
        "unavailable_services": 0,
        "active_incidents": len(INCIDENTS),
        "critical_incidents": 0,
        "buffered_outage_events": 0,
        "ingestion_errors_count": 0,
        "storage_db_available": True,
        "recent_detections": monitoring_detections(limit=10),
    }


@app.get("/api/v1/monitoring/detections")
def monitoring_detections(limit: int = 30) -> list[dict[str, Any]]:
    return [
        {
            "detection_id": "DET-101",
            "service_name": "billing-service",
            "detection_type": "threshold_breach",
            "metric_name": "latency_p99_ms",
            "classification": "confirmed_incident",
            "severity": "high",
            "observed_value": 312,
            "baseline_or_threshold": "150ms",
            "detection_timestamp": _now_iso(-15),
            "supporting_telemetry_refs": ["log-1", "tr-77bc31de"],
            "explanation": "P99 latency exceeded 150ms baseline for 3 consecutive windows.",
            "heuristic_score": 0.89,
            "score_note": "High confidence correlation with DB pool saturation.",
        }
    ][:limit]


@app.get("/api/v1/monitoring/dependencies")
def monitoring_dependencies() -> dict[str, Any]:
    return {
        "nodes": [
            {"id": s["name"], "node_type": "service", "health": s["health"], "failure_events": 2 if s["health"] == "degraded" else 0}
            for s in SERVICES
        ]
        + [
            {"id": "postgres-primary", "node_type": "database", "health": "degraded", "failure_events": 2},
            {"id": "redis-session", "node_type": "database", "health": "healthy", "failure_events": 0},
        ],
        "edges": [
            {
                "source": "api-gateway",
                "target": "auth-service",
                "edge_type": "service",
                "relationship_kind": "observed",
                "confidence": 0.99,
                "evidence_source": "opentelemetry",
                "observed_calls": 680,
                "failure_events": 0,
            },
            {
                "source": "api-gateway",
                "target": "billing-service",
                "edge_type": "service",
                "relationship_kind": "observed",
                "confidence": 0.99,
                "evidence_source": "opentelemetry",
                "observed_calls": 215,
                "failure_events": 6,
            },
            {
                "source": "billing-service",
                "target": "postgres-primary",
                "edge_type": "database",
                "relationship_kind": "observed",
                "confidence": 0.97,
                "evidence_source": "opentelemetry",
                "observed_calls": 410,
                "failure_events": 12,
            },
        ],
    }


@app.get("/api/v1/monitoring/evidence/{incident_id}")
def monitoring_evidence(incident_id: str) -> dict[str, Any]:
    return {
        "package_id": f"PKG-{incident_id}",
        "incident_id": incident_id,
        "primary_service": "billing-service",
        "affected_services": ["billing-service", "api-gateway"],
        "severity": "high",
        "incident_summary": "DB connection pool saturation causing elevated P99 latency.",
        "data_freshness_seconds": 12,
        "observed_facts": [
            {
                "evidence_id": "ev-1",
                "evidence_kind": "observed_fact",
                "source": "billing-service",
                "signal": "db_pool_active",
                "summary": "46 of 50 DB connections active",
                "severity": "high",
            }
        ],
        "calculated_values": [],
        "statistical_detections": [],
        "inferred_relationships": [],
        "missing_information": [],
        "uncertainty_notes": [],
        "estimated_char_count": 420,
    }


@app.get("/api/v1/monitoring/config")
def monitoring_config() -> dict[str, Any]:
    return {
        "collection_interval_seconds": 15,
        "window_seconds": 60,
        "correlation_window_seconds": 180,
        "sustained_anomaly_count": 3,
        "cpu_warning_pct": 75,
        "cpu_critical_pct": 90,
        "memory_warning_pct": 80,
        "memory_critical_pct": 92,
        "latency_warning_ms": 150,
        "latency_critical_ms": 300,
        "error_rate_warning_pct": 1.0,
        "error_rate_critical_pct": 5.0,
        "order_duration_warning_ms": 500,
        "order_duration_critical_ms": 1200,
        "auth_protected": False,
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
            {
                "id": "anomaly_interpretation",
                "name": "Anomaly Interpretation Agent",
                "roleDescription": "Analyzes metric spikes and baseline deviations.",
                "status": "completed",
                "progressPercent": 100,
                "findings": ["P99 latency on billing-service jumped 4.2x above baseline."],
                "evidenceReferences": ["DET-101"],
                "executionTimestamp": _now_iso(-12),
                "durationMs": 840,
                "modelBackend": "gemma-3-27b-it",
            },
            {
                "id": "log_investigation",
                "name": "Log Investigation Agent",
                "roleDescription": "Correlates structured OpenTelemetry error logs.",
                "status": "completed",
                "progressPercent": 100,
                "findings": ["Detected repeated pool timeout errors after 3000ms."],
                "evidenceReferences": ["log-1", "log-3"],
                "executionTimestamp": _now_iso(-11),
                "durationMs": 920,
                "modelBackend": "gemma-3-27b-it",
            },
            {
                "id": "dependency_investigation",
                "name": "Dependency Investigation Agent",
                "roleDescription": "Traces downstream database and service bottlenecks.",
                "status": "completed",
                "progressPercent": 100,
                "findings": ["postgres-primary query locks correlate with billing-service stalls."],
                "evidenceReferences": ["tr-77bc31de"],
                "executionTimestamp": _now_iso(-11),
                "durationMs": 760,
                "modelBackend": "gemma-3-27b-it",
            },
            {
                "id": "root_cause_reasoning",
                "name": "Root Cause Reasoning Agent",
                "roleDescription": "Synthesizes cross-signal root cause hypotheses.",
                "status": "completed",
                "progressPercent": 100,
                "findings": ["PostgreSQL connection pool exhaustion caused by long-running invoice queries."],
                "evidenceReferences": ["DET-101", "log-1", "tr-77bc31de"],
                "executionTimestamp": _now_iso(-10),
                "durationMs": 1410,
                "modelBackend": "gemma-3-27b-it",
            },
            {
                "id": "recovery_planning",
                "name": "Recovery Planning Agent",
                "roleDescription": "Selects safe, allowlisted remediation actions.",
                "status": "completed",
                "progressPercent": 100,
                "findings": ["Staged allowlisted action restart_billing_pool for operator review."],
                "evidenceReferences": ["REC-001"],
                "executionTimestamp": _now_iso(-10),
                "durationMs": 620,
                "modelBackend": "gemma-3-27b-it",
            },
        ],
        "pipelineStages": [
            {"id": "stage-1", "label": "Telemetry Ingestion", "status": "completed", "detail": "Collected metrics, logs, and traces"},
            {"id": "stage-2", "label": "Anomaly Correlation", "status": "completed", "detail": "Correlated 3 signals on billing-service"},
            {"id": "stage-3", "label": "Root Cause Synthesis", "status": "completed", "detail": "91% confidence in DB pool saturation"},
            {"id": "stage-4", "label": "Recovery Proposal", "status": "active", "detail": "Awaiting operator approval for REC-001"},
        ],
        "diagnosis": {
            "id": "DIAG-041",
            "incidentId": "INC-2026-041",
            "primaryHypothesis": "PostgreSQL connection pool saturation on billing-service due to long-running invoice reconciliation queries.",
            "supportingEvidence": [
                "db_pool_utilization at 92% (46/50 active)",
                "Pool acquisition timeout after 3000ms in billing-service",
            ],
            "alternativeHypotheses": INCIDENTS[0]["alternativeHypotheses"],
            "confidenceScore": 0.91,
            "impactedServices": ["billing-service", "api-gateway"],
            "recommendedNextAction": "Recycle billing-service DB connection pool",
            "recommendedActionKey": "restart_billing_pool",
            "reasoningSummary": [
                "Latency spike is isolated to database-backed billing endpoints.",
                "Recycling the pool clears stuck connections without dropping in-flight gateway traffic.",
            ],
            "generatedAt": _now_iso(-10),
            "modelName": "gemma-3-27b-it",
        },
    }


@app.post("/api/v1/investigation/run")
def run_investigation(payload: dict[str, Any] | None = None) -> dict[str, Any]:
    return {"accepted": True, "message": "Investigation completed successfully."}


@app.get("/api/v1/history/incidents")
def history_incidents() -> list[dict[str, Any]]:
    return [
        {
            "id": "HIST-039",
            "incidentId": "INC-2026-039",
            "title": "Redis eviction spike on auth-service",
            "affectedServices": ["auth-service"],
            "severity": "medium",
            "detectedAt": _now_iso(-1450),
            "resolvedAt": _now_iso(-1442),
            "resolutionDurationMinutes": 8,
            "rootCauseSummary": "Stale OAuth session keys accumulated after TTL misconfiguration.",
            "recoveryAttempts": [
                {
                    "actionKey": "flush_stale_sessions",
                    "label": "Flush expired session keys",
                    "outcome": "succeeded",
                    "timestamp": _now_iso(-1444),
                }
            ],
            "finalOutcome": "resolved",
            "evidenceSummary": ["Redis memory dropped from 94% to 41%"],
        }
    ]


@app.get("/api/v1/memory/outcomes")
def memory_outcomes() -> list[dict[str, Any]]:
    return [
        {
            "incident_id": "INC-2026-039",
            "service_name": "auth-service",
            "failure_domain": "cache_memory",
            "primary_root_cause": "Stale OAuth session keys",
            "anomaly_signals": ["redis_eviction_rate > 100/s"],
            "action_key": "flush_stale_sessions",
            "verification_status": "RECOVERED",
            "effective": True,
            "pre_health_score": 0.42,
            "post_health_score": 0.98,
            "lessons_learned": "Enforce strict session TTLs on auth-service Redis keys.",
            "recorded_at": _now_iso(-1430),
        }
    ]


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        await websocket.send_json(
            {
                "type": "telemetry.updated",
                "timestamp": _now_iso(),
                "payload": {"activeIncidents": len(INCIDENTS)},
            }
        )
        while True:
            await asyncio.sleep(15)
            await websocket.send_json(
                {
                    "type": "telemetry.updated",
                    "timestamp": _now_iso(),
                    "payload": {"activeIncidents": len(INCIDENTS)},
                }
            )
    except WebSocketDisconnect:
        pass
