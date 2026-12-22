from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Any, Dict, Optional

from fastapi import Header, HTTPException

AUTH_SECRET = (
    os.environ.get("ORGANIQ_AUTH_SECRET")
    or os.environ.get("TUMBUH_AUTH_SECRET")
    or "organiq-vita-cikole-sni6729-demo-secret"
).encode("utf-8")
TOKEN_TTL_SECONDS = 7 * 24 * 3600  # 7 hari
_SALT = "organiq-vita-v1:"


def _hash_password(password: str) -> str:
    return hashlib.sha256((_SALT + password).encode("utf-8")).hexdigest()


# Built-in demo accounts for UAS presentation (no external DB needed)
DEMO_USERS: Dict[str, Dict[str, str]] = {
    "pengelola@cikole.id": {
        "email": "pengelola@cikole.id",
        "name": "Raka Pratama",
        "role": "Pengelola Kebun",
        "password_hash": _hash_password("organiq2026"),
    },
    "petugas@cikole.id": {
        "email": "petugas@cikole.id",
        "name": "Siti Aminah",
        "role": "Petugas Lapangan",
        "password_hash": _hash_password("lapangan2026"),
    },
}


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * ((4 - len(data) % 4) % 4)
    return base64.urlsafe_b64decode(data + pad)


def authenticate_user(email: str, password: str) -> Optional[Dict[str, str]]:
    key = email.strip().lower()
    record = DEMO_USERS.get(key)
    if not record:
        return None
    if not hmac.compare_digest(_hash_password(password), record["password_hash"]):
        return None
    return {
        "email": record["email"],
        "name": record["name"],
        "role": record["role"],
    }


def create_token(user: Dict[str, str]) -> str:
    payload = {
        "sub": user["email"],
        "name": user["name"],
        "role": user["role"],
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    body = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(AUTH_SECRET, body.encode("ascii"), hashlib.sha256).digest())
    return f"{body}.{sig}"


def verify_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        body, sig = parts
        expected = _b64url_encode(hmac.new(AUTH_SECRET, body.encode("ascii"), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expected):
            return None
        payload = json.loads(_b64url_decode(body).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return {
            "email": str(payload.get("sub", "")),
            "name": str(payload.get("name", "")),
            "role": str(payload.get("role", "")),
        }
    except Exception:
        return None


def require_user(authorization: Optional[str] = Header(None)) -> Dict[str, str]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Sesi tidak valid atau belum masuk.")
    token = authorization.split(" ", 1)[1].strip()
    user = verify_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Sesi telah berakhir. Silakan masuk kembali.")
    return user
