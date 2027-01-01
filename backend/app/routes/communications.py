from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.permissions import ROLE_ADMIN
from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.auth import User
from app.models.communication import Conversation, ConversationParticipant, Message, SupportTicket

router = APIRouter(tags=["Messaging & Support"])


class ConversationCreate(BaseModel):
    subject: str = Field(min_length=2, max_length=200)
    participant_user_ids: list[str] = Field(default_factory=list)
    donation_id: str | None = None


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class SupportTicketCreate(BaseModel):
    category: str = Field(min_length=2, max_length=80)
    subject: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=5, max_length=2000)


class SupportTicketStatusUpdate(BaseModel):
    status: str = Field(pattern="^(OPEN|IN_PROGRESS|RESOLVED)$")


@router.get("/conversations")
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role.name == ROLE_ADMIN:
        convs = db.execute(select(Conversation).order_by(Conversation.created_at.desc())).scalars().all()
    else:
        ids = (
            db.execute(select(ConversationParticipant.conversation_id).where(ConversationParticipant.user_id == user.id))
            .scalars()
            .all()
        )
        if not ids:
            return []
        convs = db.execute(select(Conversation).where(Conversation.id.in_(ids)).order_by(Conversation.created_at.desc())).scalars().all()
    return [{"id": c.id, "subject": c.subject, "donation_id": c.donation_id, "created_at": c.created_at} for c in convs]


@router.post("/conversations", status_code=201)
def create_conversation(payload: ConversationCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv = Conversation(subject=payload.subject, donation_id=payload.donation_id)
    db.add(conv)
    db.flush()
    unique_ids = set(payload.participant_user_ids) | {user.id}
    for uid in unique_ids:
        if db.get(User, uid):
            db.add(ConversationParticipant(conversation_id=conv.id, user_id=uid))
    db.commit()
    return {"id": conv.id, "subject": conv.subject}


@router.get("/conversations/{conv_id}/messages")
def list_messages(conv_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role.name != ROLE_ADMIN:
        member = db.execute(
            select(ConversationParticipant).where(
                ConversationParticipant.conversation_id == conv_id,
                ConversationParticipant.user_id == user.id,
            )
        ).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=403, detail="Not a participant in this conversation.")
    msgs = db.execute(select(Message).where(Message.conversation_id == conv_id).order_by(Message.created_at.asc())).scalars().all()
    return [{"id": m.id, "sender_id": m.sender_id, "body": m.body, "created_at": m.created_at} for m in msgs]


@router.post("/conversations/{conv_id}/messages", status_code=201)
def post_message(conv_id: str, payload: MessageCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role.name != ROLE_ADMIN:
        member = db.execute(
            select(ConversationParticipant).where(
                ConversationParticipant.conversation_id == conv_id,
                ConversationParticipant.user_id == user.id,
            )
        ).scalar_one_or_none()
        if not member:
            raise HTTPException(status_code=403, detail="Not a participant in this conversation.")
    msg = Message(conversation_id=conv_id, sender_id=user.id, body=payload.body)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return {"id": msg.id, "sender_id": msg.sender_id, "body": msg.body, "created_at": msg.created_at}


@router.get("/support-tickets")
def list_tickets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = select(SupportTicket).order_by(SupportTicket.created_at.desc())
    if user.role.name != ROLE_ADMIN:
        stmt = stmt.where(SupportTicket.user_id == user.id)
    rows = db.execute(stmt).scalars().all()
    return [
        {"id": t.id, "category": t.category, "subject": t.subject, "description": t.description, "status": t.status, "created_at": t.created_at}
        for t in rows
    ]


@router.post("/support-tickets", status_code=201)
def create_ticket(payload: SupportTicketCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t = SupportTicket(user_id=user.id, category=payload.category, subject=payload.subject, description=payload.description)
    db.add(t)
    db.commit()
    db.refresh(t)
    return {"id": t.id, "status": t.status}


@router.patch("/support-tickets/{ticket_id}")
def update_ticket_status(
    ticket_id: str,
    payload: SupportTicketStatusUpdate,
    _: User = Depends(require_roles(ROLE_ADMIN)),
    db: Session = Depends(get_db),
):
    t = db.get(SupportTicket, ticket_id)
    if not t:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    t.status = payload.status
    db.commit()
    return {"id": t.id, "status": t.status}
