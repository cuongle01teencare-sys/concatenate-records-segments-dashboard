from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from google.cloud import storage
from google.cloud.storage.blob import Blob


BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
DEFAULT_BUCKET = "meet-captures-2026"
DEFAULT_PREFIX = "captures/"
DEFAULT_BACKLOG_PREFIX = "backlogs/"
BLOB_CACHE: dict[str, dict[str, dict[str, Any]]] = {}
BACKLOG_CACHE: dict[str, dict[str, dict[str, Any]]] = {}

app = FastAPI(title="Concatenated Records Dashboard")

app.mount(
    "/static",
    StaticFiles(directory=STATIC_DIR),
    name="static",
)


@dataclass
class SessionSummary:
    session_path: str
    segment_a: str
    segment_b: str
    source_chunks: int = 0
    segment_cs: set[str] = field(default_factory=set)
    segment_c_chunks: dict[str, int] = field(default_factory=dict)
    segment_c_output_blobs: dict[str, str] = field(default_factory=dict)
    segment_c_concatenated: set[str] = field(default_factory=set)
    segment_b_from_c_concatenated: bool = False
    segment_b_direct_concatenated: bool = False
    segment_b_from_c_blob: str | None = None
    segment_b_direct_blob: str | None = None

    def to_api(self) -> dict[str, Any]:
        segment_c_total = len(self.segment_cs)
        segment_c_concatenated = len(self.segment_c_concatenated)
        segment_c_success_rate = (
            segment_c_concatenated / segment_c_total
            if segment_c_total
            else 0
        )

        return {
            "session_path": self.session_path,
            "segment_a": self.segment_a,
            "segment_b": self.segment_b,
            "source_chunks": self.source_chunks,
            "segment_c_total": segment_c_total,
            "segment_c_concatenated": segment_c_concatenated,
            "segment_c_failure_rate": 1 - segment_c_success_rate,
            "segment_b_from_c_concatenated": (
                self.segment_b_from_c_concatenated
            ),
            "segment_b_direct_concatenated": (
                self.segment_b_direct_concatenated
            ),
            "segment_b_prefix": f"{self.session_path}/",
            "segment_b_from_c_blob": self.segment_b_from_c_blob,
            "segment_b_direct_blob": self.segment_b_direct_blob,
            "segment_cs": sorted(self.segment_cs),
            "segment_c_concatenated_names": sorted(
                self.segment_c_concatenated
            ),
            "segment_c_details": [
                {
                    "segment_c": segment_c,
                    "source_chunks": self.segment_c_chunks.get(
                        segment_c,
                        0,
                    ),
                    "concatenated": (
                        segment_c in self.segment_c_concatenated
                    ),
                    "concatenated_blob": (
                        self.segment_c_output_blobs.get(segment_c)
                    ),
                }
                for segment_c in sorted(self.segment_cs)
            ],
        }


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/sessions")
def list_session_summaries(
    bucket_name: str = Query(DEFAULT_BUCKET, alias="bucket"),
    blob_prefix: str = Query("", alias="prefix"),
    segment_a: str = "",
    segment_b: str = "",
    segment_c: str = "",
    page_token: str | None = None,
    max_sessions: int = Query(25, ge=1, le=250),
    gcs_page_size: int = Query(1000, ge=100, le=5000),
    max_gcs_pages: int = Query(20, ge=1, le=100),
) -> dict[str, Any]:
    normalized_prefix = normalize_blob_prefix(
        bucket_name=bucket_name,
        value=blob_prefix,
    )
    effective_prefix = build_effective_prefix(
        normalized_prefix=normalized_prefix,
        segment_a=segment_a,
        segment_b=segment_b,
    )
    cache_key = build_cache_key(
        bucket_name=bucket_name,
        effective_prefix=effective_prefix,
        segment_a=segment_a,
        segment_b=segment_b,
        segment_c=segment_c,
    )
    cached_blobs = BLOB_CACHE.setdefault(
        cache_key,
        {},
    )

    client = storage.Client()
    bucket = client.bucket(bucket_name)
    iterator = bucket.list_blobs(
        prefix=effective_prefix,
        page_token=page_token,
        page_size=gcs_page_size,
    )

    sessions: dict[str, SessionSummary] = {}
    scanned_blobs = 0
    scanned_pages = 0
    next_page_token: str | None = None

    for page in iterator.pages:
        scanned_pages += 1

        for blob in page:
            scanned_blobs += 1
            cache_blob(
                cached_blobs=cached_blobs,
                blob=blob,
            )
            apply_blob_to_sessions(
                sessions=sessions,
                blob_name=blob.name or "",
                segment_a_filter=segment_a,
                segment_b_filter=segment_b,
                segment_c_filter=segment_c,
            )

        next_page_token = getattr(
            iterator,
            "next_page_token",
            None,
        )

        if (
            len(sessions) >= max_sessions
            or next_page_token is None
            or scanned_pages >= max_gcs_pages
        ):
            break

    session_items = [
        session.to_api()
        for session in sorted(
            sessions.values(),
            key=lambda item: item.session_path,
        )
    ]

    return {
        "bucket": bucket_name,
        "requested_prefix": normalized_prefix,
        "effective_prefix": effective_prefix,
        "next_page_token": next_page_token,
        "has_more": next_page_token is not None,
        "scanned_blobs": scanned_blobs,
        "scanned_pages": scanned_pages,
        "cached_blobs": len(cached_blobs),
        "session_count": len(session_items),
        "metrics": calculate_metrics(session_items),
        "sessions": session_items,
    }


@app.get("/api/backlogs")
def list_backlogs(
    bucket_name: str = Query(DEFAULT_BUCKET, alias="bucket"),
    backlog_prefix: str = Query(DEFAULT_BACKLOG_PREFIX, alias="prefix"),
    page_token: str | None = None,
    page_size: int = Query(100, ge=1, le=1000),
) -> dict[str, Any]:
    effective_prefix = normalize_backlog_prefix(backlog_prefix)
    cache_key = f"{bucket_name}|{effective_prefix}"
    cached_backlogs = BACKLOG_CACHE.setdefault(
        cache_key,
        {},
    )

    client = storage.Client()
    bucket = client.bucket(bucket_name)
    iterator = bucket.list_blobs(
        prefix=effective_prefix,
        page_token=page_token,
        page_size=page_size,
    )

    backlogs: list[dict[str, Any]] = []
    scanned_blobs = 0
    next_page_token: str | None = None

    for page in iterator.pages:
        for blob in page:
            scanned_blobs += 1

            if blob.name and blob.name.endswith("/"):
                continue

            item = backlog_to_api(blob)
            cached_backlogs[item["name"]] = item
            backlogs.append(item)

        next_page_token = getattr(
            iterator,
            "next_page_token",
            None,
        )
        break

    return {
        "bucket": bucket_name,
        "effective_prefix": effective_prefix,
        "next_page_token": next_page_token,
        "has_more": next_page_token is not None,
        "scanned_blobs": scanned_blobs,
        "cached_backlogs": len(cached_backlogs),
        "backlogs": backlogs,
    }


@app.get("/api/backlogs/content")
def get_backlog_content(
    bucket_name: str = Query(DEFAULT_BUCKET, alias="bucket"),
    name: str = Query(..., min_length=1),
) -> dict[str, Any]:
    normalized_name = name.strip().lstrip("/")

    if not normalized_name.startswith(DEFAULT_BACKLOG_PREFIX):
        raise HTTPException(
            status_code=400,
            detail="Backlog blob name must start with backlogs/.",
        )

    client = storage.Client()
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(normalized_name)

    if not blob.exists():
        raise HTTPException(
            status_code=404,
            detail="Backlog blob was not found.",
        )

    return {
        "bucket": bucket_name,
        "name": normalized_name,
        "content": blob.download_as_text(encoding="utf-8"),
    }


def normalize_blob_prefix(
    *,
    bucket_name: str,
    value: str,
) -> str:
    prefix = value.strip()

    if not prefix:
        return DEFAULT_PREFIX

    gs_prefix = f"gs://{bucket_name}/"
    if prefix.startswith(gs_prefix):
        prefix = prefix[len(gs_prefix):]

    if prefix.startswith(f"{bucket_name}/"):
        prefix = prefix[len(bucket_name) + 1:]

    prefix = prefix.lstrip("/")

    if prefix and not prefix.startswith(DEFAULT_PREFIX):
        return f"{DEFAULT_PREFIX}{prefix}"

    return prefix or DEFAULT_PREFIX


def normalize_backlog_prefix(value: str) -> str:
    prefix = value.strip().lstrip("/")

    if not prefix:
        return DEFAULT_BACKLOG_PREFIX

    if not prefix.startswith(DEFAULT_BACKLOG_PREFIX):
        return f"{DEFAULT_BACKLOG_PREFIX}{prefix}"

    return prefix


def backlog_to_api(blob: Blob) -> dict[str, Any]:
    return {
        "name": blob.name or "",
        "size": blob.size,
        "content_type": blob.content_type,
        "updated": blob.updated.isoformat() if blob.updated else None,
    }


def build_cache_key(
    *,
    bucket_name: str,
    effective_prefix: str,
    segment_a: str,
    segment_b: str,
    segment_c: str,
) -> str:
    return "|".join(
        [
            bucket_name,
            effective_prefix,
            segment_a.strip(),
            segment_b.strip(),
            segment_c.strip(),
        ]
    )


def cache_blob(
    *,
    cached_blobs: dict[str, dict[str, Any]],
    blob: Blob,
) -> None:
    blob_name = blob.name or ""

    if not blob_name:
        return

    cached_blobs[blob_name] = {
        "name": blob_name,
        "size": blob.size,
        "content_type": blob.content_type,
        "updated": blob.updated.isoformat() if blob.updated else None,
    }


def build_effective_prefix(
    *,
    normalized_prefix: str,
    segment_a: str,
    segment_b: str,
) -> str:
    clean_segment_a = segment_a.strip().strip("/")
    clean_segment_b = segment_b.strip().strip("/")

    if normalized_prefix != DEFAULT_PREFIX:
        return normalized_prefix

    if clean_segment_a and clean_segment_b:
        return f"{DEFAULT_PREFIX}{clean_segment_a}/{clean_segment_b}/"

    if clean_segment_a:
        return f"{DEFAULT_PREFIX}{clean_segment_a}/"

    return normalized_prefix


def apply_blob_to_sessions(
    *,
    sessions: dict[str, SessionSummary],
    blob_name: str,
    segment_a_filter: str,
    segment_b_filter: str,
    segment_c_filter: str,
) -> None:
    parts = blob_name.split("/")

    if len(parts) < 3 or parts[0] != "captures":
        return

    segment_a = parts[1]
    segment_b = parts[2]

    if not matches_filter(segment_a, segment_a_filter):
        return

    if not matches_filter(segment_b, segment_b_filter):
        return

    session_path = "/".join(parts[:3])
    session = sessions.setdefault(
        session_path,
        SessionSummary(
            session_path=session_path,
            segment_a=segment_a,
            segment_b=segment_b,
        ),
    )

    if is_participant_blob(parts):
        current_segment_c = parts[4]

        if not matches_filter(current_segment_c, segment_c_filter):
            return

        session.segment_cs.add(current_segment_c)

        if is_source_webm_chunk(parts):
            session.source_chunks += 1
            session.segment_c_chunks[current_segment_c] = (
                session.segment_c_chunks.get(current_segment_c, 0)
                + 1
            )
            return

        if is_participant_concatenated_webm(parts):
            session.segment_c_concatenated.add(current_segment_c)
            session.segment_c_output_blobs[current_segment_c] = blob_name

        return

    if segment_c_filter.strip():
        return

    if is_session_concatenated_blob(parts):
        output_name = parts[4]

        if output_name == f"{segment_b}_from_c.webm":
            session.segment_b_from_c_concatenated = True
            session.segment_b_from_c_blob = blob_name
            return

        if output_name == f"{segment_b}.webm":
            session.segment_b_direct_concatenated = True
            session.segment_b_direct_blob = blob_name


def is_participant_blob(parts: list[str]) -> bool:
    return (
        len(parts) >= 7
        and parts[3] == "participants"
    )


def is_source_webm_chunk(parts: list[str]) -> bool:
    return (
        len(parts) >= 7
        and parts[5] == "video"
        and parts[-1].lower().endswith(".webm")
    )


def is_participant_concatenated_webm(parts: list[str]) -> bool:
    return (
        len(parts) >= 7
        and parts[5] == "concatenated"
        and parts[-1].lower().endswith(".webm")
    )


def is_session_concatenated_blob(parts: list[str]) -> bool:
    return (
        len(parts) >= 5
        and parts[3] == "concatenated"
        and parts[4].lower().endswith(".webm")
    )


def matches_filter(
    value: str,
    filter_value: str,
) -> bool:
    clean_filter = filter_value.strip().lower()

    if not clean_filter:
        return True

    return clean_filter in value.lower()


def calculate_metrics(
    session_items: list[dict[str, Any]],
) -> dict[str, Any]:
    total_sessions = len(session_items)
    total_segment_c = sum(
        item["segment_c_total"]
        for item in session_items
    )
    total_segment_c_concatenated = sum(
        item["segment_c_concatenated"]
        for item in session_items
    )
    segment_b_from_c = sum(
        1
        for item in session_items
        if item["segment_b_from_c_concatenated"]
    )
    segment_b_direct = sum(
        1
        for item in session_items
        if item["segment_b_direct_concatenated"]
    )

    segment_c_success_rate = (
        total_segment_c_concatenated / total_segment_c
        if total_segment_c
        else 0
    )

    return {
        "total_segment_b": total_sessions,
        "total_sessions": total_sessions,
        "total_segment_c": total_segment_c,
        "total_segment_c_concatenated": total_segment_c_concatenated,
        "segment_c_success_rate": segment_c_success_rate,
        "segment_c_failure_rate": 1 - segment_c_success_rate,
        "total_segment_b_from_c_concatenated": segment_b_from_c,
        "total_segment_b_direct_concatenated": segment_b_direct,
        "segment_b_from_c_rate": (
            segment_b_from_c / total_sessions
            if total_sessions
            else 0
        ),
        "segment_b_direct_rate": (
            segment_b_direct / total_sessions
            if total_sessions
            else 0
        ),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
    )
