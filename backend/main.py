"""
BriefReady Backend — Python + FastAPI
- Structured JSON extraction via Gemini API + Pydantic validation
- Optional Supabase (PostgreSQL) persistence for briefs & revisions
- ReportLab programmatic PDF brief export
"""

import json
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
SUPABASE_SCHEMA = os.getenv("SUPABASE_SCHEMA", "sql18").strip()

app = FastAPI(title="BriefReady API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory fallback store when Supabase env vars are not configured
MEMORY_BRIEFS: Dict[str, Dict[str, Any]] = {}


# ==================== PYDANTIC SCHEMAS ====================
class AnalyzeRequest(BaseModel):
    fullText: str = Field(..., min_length=1)
    title: Optional[str] = "Untitled Project Brief"
    revision: Optional[int] = 1


class QuoteItem(BaseModel):
    text: str
    source_quote: str


class MissingItem(BaseModel):
    text: str


class QuestionItem(BaseModel):
    priority: Literal["HIGH", "MEDIUM", "LOW"] = "MEDIUM"
    question: str
    reason: str = "Clarifies project scope."


class DeliverableItem(BaseModel):
    text: str
    done: bool = False


class AnalysisResponse(BaseModel):
    confirmed: List[QuoteItem] = Field(default_factory=list)
    unclear: List[QuoteItem] = Field(default_factory=list)
    missing: List[MissingItem] = Field(default_factory=list)
    questions: List[QuestionItem] = Field(default_factory=list)
    deliverables: List[str] = Field(default_factory=list)


class SaveBriefRequest(BaseModel):
    id: Optional[str] = None
    project_title: str = "Untitled Project Brief"
    revision: str = "v1"
    guardrail: Dict[str, Any] = Field(default_factory=dict)
    confirmed: List[Dict[str, Any]] = Field(default_factory=list)
    unclear: List[Dict[str, Any]] = Field(default_factory=list)
    missing: List[Dict[str, Any]] = Field(default_factory=list)
    questions: List[Dict[str, Any]] = Field(default_factory=list)
    deliverables: List[Dict[str, Any]] = Field(default_factory=list)


# ==================== GEMINI STRUCTURED CALL ====================
SYSTEM_INSTRUCTION = """You are BriefReady, an audit-first software requirement clarification engine.
Extract requirements STRICTLY from the provided text.
RULES:
1. Never invent assumptions. If a detail (budget, exact deadline, payment methods, admin dashboard, content ownership, hosting) is not explicitly stated, put it in "missing".
2. Every item in "confirmed" and "unclear" MUST have a verbatim "source_quote" copied character-for-character from the input text.
3. Flag vague terms ("modern", "clean", "affordable", "soon", "ASAP", "quickly", "simple", "easily") under "unclear".
4. Rank "questions" as HIGH, MEDIUM, or LOW based on scope/cost/timeline impact.
5. Return ONLY valid JSON matching the schema."""


async def call_gemini_structured(full_text: str) -> AnalysisResponse:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY is not set in backend/.env")

    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    )

    payload = {
        "contents": [{"parts": [{"text": f"Analyze this client project request:\n\n{full_text}"}]}],
        "systemInstruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "confirmed": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "text": {"type": "STRING"},
                                "source_quote": {"type": "STRING"},
                            },
                            "required": ["text", "source_quote"],
                        },
                    },
                    "unclear": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "text": {"type": "STRING"},
                                "source_quote": {"type": "STRING"},
                            },
                            "required": ["text", "source_quote"],
                        },
                    },
                    "missing": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {"text": {"type": "STRING"}},
                            "required": ["text"],
                        },
                    },
                    "questions": {
                        "type": "ARRAY",
                        "items": {
                            "type": "OBJECT",
                            "properties": {
                                "priority": {"type": "STRING", "enum": ["HIGH", "MEDIUM", "LOW"]},
                                "question": {"type": "STRING"},
                                "reason": {"type": "STRING"},
                            },
                            "required": ["priority", "question", "reason"],
                        },
                    },
                    "deliverables": {"type": "ARRAY", "items": {"type": "STRING"}},
                },
                "required": ["confirmed", "unclear", "missing", "questions", "deliverables"],
            },
        },
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(url, json=payload)

    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code, detail=f"Gemini error: {resp.text}")

    data = resp.json()
    try:
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(raw_text)
        return AnalysisResponse.model_validate(parsed)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Invalid Gemini JSON schema: {exc}") from exc


# ==================== SUPABASE (POSTGRESQL) HELPERS ====================
def supabase_enabled() -> bool:
    return bool(SUPABASE_URL and SUPABASE_SERVICE_KEY)


async def persist_brief_record(record: Dict[str, Any]) -> Dict[str, Any]:
    MEMORY_BRIEFS[record["id"]] = record
    if not supabase_enabled():
        return record

    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Content-Type": "application/json",
        "Accept-Profile": SUPABASE_SCHEMA,
        "Content-Profile": SUPABASE_SCHEMA,
        "Prefer": "resolution=merge-duplicates,return=representation",
    }
    row = {
        "id": record["id"],
        "project_title": record["project_title"],
        "revision": record["revision"],
        "payload": record,
        "updated_at": record["updated_at"],
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(f"{SUPABASE_URL}/rest/v1/briefs", headers=headers, json=row)
    if resp.status_code not in (200, 201):
        raise HTTPException(status_code=502, detail=f"Supabase insert failed: {resp.text}")
    return record


async def fetch_brief_record(brief_id: str) -> Optional[Dict[str, Any]]:
    if brief_id in MEMORY_BRIEFS:
        return MEMORY_BRIEFS[brief_id]
    if not supabase_enabled():
        return None

    headers = {
        "apikey": SUPABASE_SERVICE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_KEY}",
        "Accept-Profile": SUPABASE_SCHEMA,
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{SUPABASE_URL}/rest/v1/briefs?id=eq.{brief_id}&select=payload",
            headers=headers,
        )
    if resp.status_code != 200:
        return None
    rows = resp.json()
    if not rows:
        return None
    record = rows[0]["payload"]
    MEMORY_BRIEFS[brief_id] = record
    return record


# ==================== REPORTLAB PDF GENERATOR ====================
def build_pdf_bytes(brief: Dict[str, Any]) -> bytes:
    from io import BytesIO

    buf = BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    styles = getSampleStyleSheet()

    kicker_style = ParagraphStyle(
        "Kicker",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#C85A32"),
        spaceAfter=4,
    )
    title_style = ParagraphStyle(
        "TitleCustom",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#141413"),
        spaceAfter=4,
    )
    meta_style = ParagraphStyle(
        "Meta",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=12,
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#141413"),
        spaceBefore=10,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "BodyCustom",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#334155"),
        leading=13,
    )

    story = [
        Paragraph("BRIEFREADY SIGN-OFF SPECIFICATION", kicker_style),
        Paragraph(brief.get("project_title", "Project Brief"), title_style),
        Paragraph(
            f"Revision {brief.get('revision', 'v1')} • Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
            meta_style,
        ),
    ]

    def add_list_section(title: str, lines: List[str]) -> None:
        story.append(Paragraph(title, heading_style))
        if not lines:
            story.append(Paragraph("• None", body_style))
        else:
            for line in lines:
                story.append(Paragraph(f"• {line}", body_style))
                story.append(Spacer(1, 2))

    confirmed_lines = [
        f"<b>{item.get('text', '')}</b>"
        + (f" — <i>“{item.get('source_quote')}”</i>" if item.get("source_quote") else "")
        for item in brief.get("confirmed", [])
    ]
    unclear_lines = [item.get("text", "") for item in brief.get("unclear", [])]
    missing_lines = [item.get("text", "") for item in brief.get("missing", [])]
    question_lines = [
        f"[{q.get('priority', 'MEDIUM')}] {q.get('question', '')}"
        for q in brief.get("questions", [])
    ]
    deliverable_lines = [
        f"{'[x]' if d.get('done') else '[ ]'} {d.get('text', '')}"
        for d in brief.get("deliverables", [])
    ]

    add_list_section("1. Confirmed Requirements (Quote-Backed)", confirmed_lines)
    add_list_section("2. Unclear Items (To be confirmed)", unclear_lines)
    add_list_section("3. Missing Details (To be confirmed)", missing_lines)
    add_list_section("4. Prioritised Client Questions", question_lines)
    add_list_section("5. Deliverables Checklist", deliverable_lines)

    doc.build(story)
    return buf.getvalue()


# ==================== ROUTES ====================
@app.get("/health")
async def health() -> Dict[str, Any]:
    return {
        "ok": True,
        "service": "briefready-fastapi",
        "supabase_enabled": supabase_enabled(),
    }


@app.post("/api/analyze", response_model=AnalysisResponse)
async def analyze(req: AnalyzeRequest) -> AnalysisResponse:
    return await call_gemini_structured(req.fullText)


@app.post("/api/briefs")
async def save_brief(req: SaveBriefRequest) -> Dict[str, Any]:
    brief_id = req.id or str(uuid.uuid4())
    record = {
        "id": brief_id,
        "project_title": req.project_title,
        "revision": req.revision,
        "guardrail": req.guardrail,
        "confirmed": req.confirmed,
        "unclear": req.unclear,
        "missing": req.missing,
        "questions": req.questions,
        "deliverables": req.deliverables,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    saved = await persist_brief_record(record)
    return {"id": brief_id, "brief": saved}


@app.get("/api/briefs/{brief_id}")
async def get_brief(brief_id: str) -> Dict[str, Any]:
    record = await fetch_brief_record(brief_id)
    if not record:
        raise HTTPException(status_code=404, detail="Brief not found")
    return record


@app.post("/api/briefs/pdf")
async def export_brief_pdf(req: SaveBriefRequest) -> Response:
    pdf_bytes = build_pdf_bytes(req.model_dump())
    safe_name = "".join(c if c.isalnum() or c in ("_", "-") else "_" for c in req.project_title.lower())
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}_{req.revision}.pdf"'},
    )