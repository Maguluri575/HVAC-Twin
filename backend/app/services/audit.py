import json
from datetime import datetime
from fastapi import Request
from sqlalchemy.orm import Session
from app.db.models import ActivityAuditLog, LoginHistory, User


def portal_from_role(role: str) -> str:
    """Maps backend RBAC role names to portal keys."""
    r = (role or "").lower()
    if "admin" in r:
        return "admin"
    if "engineer" in r or "maintenance" in r:
        return "engineer"
    return "viewer"


def record_login(
    db: Session,
    email: str,
    portal: str,
    status: str,
    request: Request | None = None,
    user: User | None = None,
    failure_reason: str = "",
) -> LoginHistory:
    """Persists every login attempt and updates last_login_at on success."""
    ip = request.client.host if (request and request.client) else ""
    ua = request.headers.get("user-agent", "")[:300] if request else ""
    entry = LoginHistory(
        user_id=user.id if user else None,
        email=email,
        portal=portal,
        role_at_login=user.role if user else None,
        login_status=status,
        ip_address=ip,
        user_agent=ua,
        failure_reason=failure_reason,
    )
    db.add(entry)
    if user and status == "SUCCESS":
        user.last_login_at = datetime.utcnow()
        user.portal = portal_from_role(user.role)
    db.commit()
    db.refresh(entry)
    return entry


def record_action(
    db: Session,
    user: User,
    action: str,
    target_table: str = "",
    target_id: str | int = "",
    details: dict | None = None,
):
    """Logs a user-attributed operational action for per-login auditing."""
    entry = ActivityAuditLog(
        user_id=user.id,
        portal=portal_from_role(user.role),
        action=action,
        target_table=target_table,
        target_id=str(target_id),
        details_json=json.dumps(details or {}, default=str),
    )
    db.add(entry)
    db.commit()
