"""Saving a garden to a Google sign-in, and moving a guest garden into it.

Design-system "Bringing learners back" (founder's decision, 2026-12-23). Guests stay as they are. Signing
in links the guest's garden to the sign-in, under a new id, so the old private link stops opening it. Signing
in on another device merges that device's guest garden into the account's: nothing is lost, and a concept
practised on both devices is shown once.

The sign-in itself happens between the browser, Google and Supabase Auth. The API is handed Supabase's
access token once, asks Supabase who it belongs to, and keeps only that user id.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
from typing import Any

import httpx
from sqlalchemy import delete, inspect, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import (
    Account,
    Attempt,
    Bed,
    ClaimKey,
    CoachSession,
    Learner,
    MapLink,
    Memory,
    PushSubscription,
    ServedItem,
    WorkbenchRun,
    new_id,
)
from .loop import Conflict, LoopError

logger = logging.getLogger(__name__)


class SignInError(LoopError):
    status = 401


class NotYourGarden(LoopError):
    status = 403


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def keep_claim_key(session: Session, learner_id: str, key: str) -> bool | None:
    """Keep the browser's key for its garden. The browser makes and stores it first, so a lost reply can be
    sent again. False if the garden already has another key; None if it can't be kept just now."""
    try:
        kept = session.get(ClaimKey, learner_id)
        if kept is None:
            session.add(ClaimKey(learner_id=learner_id, key_hash=_hash(key)))
            session.commit()
            return True
        return hmac.compare_digest(kept.key_hash, _hash(key))
    except SQLAlchemyError as exc:
        session.rollback()
        logger.warning("Couldn't keep a claim key (%s)", type(exc).__name__)
        return None


def _check_claim(session: Session, guest_id: str, claim_key: str | None, borrowed: bool) -> None:
    """A garden is saved only by the browser that started it: a garden link carries no key."""
    refused = borrowed
    # The code can deploy before the migration. Any other database error stops the save.
    if inspect(session.connection()).has_table(ClaimKey.__tablename__):
        kept = session.get(ClaimKey, guest_id)
        if kept is not None:
            refused = not hmac.compare_digest(kept.key_hash, _hash(claim_key or ""))
    if refused:
        raise NotYourGarden(
            "This garden was opened from a link. Sign in from the browser where you started it.",
            "not-your-garden",
        )


def sign_in_enabled() -> bool:
    """On only with all three Supabase settings: without the secret key a deleted account would keep its
    sign-in and email in Supabase, which the delete promise rules out (review F5)."""
    s = get_settings()
    return (
        s.supabase_url is not None
        and s.supabase_publishable_key is not None
        and s.supabase_secret_key is not None
    )


def user_id_for(token: str) -> str:
    """The Supabase Auth user behind an access token, asked of Supabase itself. Raises SignInError."""
    s = get_settings()
    if s.supabase_url is None or s.supabase_publishable_key is None:
        raise Conflict("Sign-in isn't set up yet.", "sign-in-off")
    key = s.supabase_publishable_key.get_secret_value()
    try:
        response = httpx.get(
            f"{str(s.supabase_url).rstrip('/')}/auth/v1/user",
            headers={"apikey": key, "Authorization": f"Bearer {token}"},
            timeout=10,
        )
    except httpx.HTTPError as exc:
        logger.warning("Supabase Auth unreachable (%s)", type(exc).__name__)
        raise SignInError("Couldn't check your sign-in. Try again.", "sign-in-unavailable") from exc
    if response.status_code != 200:
        raise SignInError("That sign-in didn't work. Try again.", "sign-in-invalid")
    body = response.json()
    # Google only: Supabase also offers email sign-up by default, which the app does not.
    if body.get("app_metadata", {}).get("providers") != ["google"]:
        raise SignInError("Sign in with Google to save your garden.", "google-only")
    user_id = body.get("id")
    if not isinstance(user_id, str) or not user_id:
        raise SignInError("That sign-in didn't work. Try again.", "sign-in-invalid")
    return user_id


def _has_work(session: Session, learner_id: str) -> bool:
    return (
        session.scalar(select(ServedItem.id).where(ServedItem.learner_id == learner_id).limit(1)) is not None
        or session.scalar(select(Bed.id).where(Bed.learner_id == learner_id).limit(1)) is not None
    )


def merge_learner(session: Session, src: Learner, dst: Learner) -> None:
    """Move everything of `src` into `dst`, then delete `src`.

    A skill planted on both keeps the earlier planting. A concept remembered on both keeps the memory with
    more held checks (then the later review); every answer from both is kept as evidence.
    """
    if src.id == dst.id:
        return
    s, d = src.id, dst.id
    dst_beds = {b.skill_id: b for b in session.scalars(select(Bed).where(Bed.learner_id == d))}
    for bed in session.scalars(select(Bed).where(Bed.learner_id == s)).all():
        kept = dst_beds.get(bed.skill_id)
        if kept is None:
            bed.learner_id = d
            continue
        kept.planted_at = min(kept.planted_at, bed.planted_at)
        session.delete(bed)
    dst_mem = {m.concept_id: m for m in session.scalars(select(Memory).where(Memory.learner_id == d))}
    for mem in session.scalars(select(Memory).where(Memory.learner_id == s)).all():
        kept = dst_mem.get(mem.concept_id)
        if kept is None:
            mem.learner_id = d
        elif (mem.checks, mem.last_review_at) > (kept.checks, kept.last_review_at):
            session.delete(kept)
            session.flush()
            mem.learner_id = d
        else:
            session.delete(mem)
    mine = {
        (m.skill_id, m.concept_id, m.builds_on)
        for m in session.scalars(select(MapLink).where(MapLink.learner_id == d))
    }
    # Copied, not moved: the guest's rows go with the guest. Links both gardens drew are kept once.
    for m in session.scalars(select(MapLink).where(MapLink.learner_id == s)).all():
        if (m.skill_id, m.concept_id, m.builds_on) not in mine:
            session.add(MapLink(
                learner_id=d, skill_id=m.skill_id, concept_id=m.concept_id, builds_on=m.builds_on, at=m.at,
            ))
    session.flush()
    taken = set(session.scalars(select(WorkbenchRun.run_id).where(WorkbenchRun.learner_id == d)))
    if taken:
        session.execute(
            delete(WorkbenchRun).where(WorkbenchRun.learner_id == s, WorkbenchRun.run_id.in_(taken))
        )
    for table in (ServedItem, Attempt, CoachSession, WorkbenchRun, PushSubscription):
        session.execute(update(table).where(table.learner_id == s).values(learner_id=d))
    session.flush()
    # Deleted with a statement, not the ORM: the guest's loaded collections still list rows moved above.
    session.execute(delete(Learner).where(Learner.id == s))
    session.expire_all()


def link(
    session: Session, guest: Learner, user_id: str, claim_key: str | None = None, borrowed: bool = False
) -> dict[str, Any]:
    """Save this device's garden to the sign-in. Returns the garden the device should now use."""
    account = session.get(Account, user_id)
    own = session.scalar(select(Account).where(Account.learner_id == guest.id))
    if own is not None and own.id != user_id:
        raise Conflict("This garden is saved to another account. Sign out first.", "other-account")
    if own is None:
        _check_claim(session, guest.id, claim_key, borrowed)
    if account is None:
        # First sign-in: the garden moves to a new id, so the old private link stops opening it.
        fresh = Learner(id=new_id(), name=guest.name, timezone=guest.timezone)
        fresh.clock_offset_days = guest.clock_offset_days
        session.add(fresh)
        session.flush()
        merge_learner(session, guest, fresh)
        session.add(Account(id=user_id, learner_id=fresh.id))
        session.flush()
        return {"learner_id": fresh.id, "merged": False, "new_account": True}
    if account.learner_id == guest.id:
        return {"learner_id": guest.id, "merged": False, "new_account": False}
    target = session.get(Learner, account.learner_id)
    assert target is not None  # the account's garden is deleted with it
    merged = _has_work(session, guest.id)
    merge_learner(session, guest, target)
    return {"learner_id": target.id, "merged": merged, "new_account": False}


def is_saved(session: Session, learner_id: str) -> bool:
    return session.scalar(select(Account.id).where(Account.learner_id == learner_id)) is not None


def _delete_sign_in(user_id: str) -> bool:
    """Delete a user from Supabase Auth with the secret key. True once it is gone (or was never there)."""
    s = get_settings()
    if s.supabase_url is None or s.supabase_secret_key is None:
        return False
    key = s.supabase_secret_key.get_secret_value()
    try:
        r = httpx.delete(
            f"{str(s.supabase_url).rstrip('/')}/auth/v1/admin/users/{user_id}",
            headers={"apikey": key, "Authorization": f"Bearer {key}"},
            timeout=10,
        )
    except httpx.HTTPError as exc:
        logger.warning("Supabase Auth unreachable when deleting a user (%s)", type(exc).__name__)
        return False
    return r.status_code in (200, 204, 404)


def delete_account(session: Session, learner: Learner, user_id: str) -> dict[str, Any]:
    """Delete the account and its garden everywhere, and the sign-in from Supabase Auth.

    Only the account's own Google sign-in, made just now, can delete it: the garden id alone is not enough
    (review F6). The garden and everything in it go with the learner row (foreign keys cascade).
    """
    account = session.scalar(select(Account).where(Account.learner_id == learner.id))
    if account is None:
        raise Conflict("This garden isn't saved to an account.", "no-account")
    if account.id != user_id:
        # Picking another Google account here made a sign-in in Supabase. If that account holds no garden,
        # delete it again, so a mistaken pick leaves nothing of the learner behind (follow-up review N1).
        if session.scalar(select(Account.id).where(Account.id == user_id)) is None:
            _delete_sign_in(user_id)
        raise Conflict(
            "That's a different Google account from the one this garden is saved to. Nothing was deleted.",
            "other-account",
        )
    sign_in_deleted = _delete_sign_in(account.id)
    if not sign_in_deleted:
        raise SignInError(
            "Couldn't delete your sign-in just now. Nothing was deleted. Try again.", "delete-failed"
        )
    session.execute(delete(Learner).where(Learner.id == learner.id))
    session.expire_all()
    return {"deleted": True, "sign_in_deleted": sign_in_deleted}
