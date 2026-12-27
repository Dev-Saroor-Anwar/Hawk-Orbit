"""Sign-in sessions, kept in Redis so every copy of the API knows them.

The browser's cookie is a signed token that carries the session's id. While Redis answers,
the session must be there, so signing out ends it everywhere at once, even for someone who
copied the cookie. While Redis is off or down, the signature, the expiry date and the
password stamp in the token decide on their own: an outage signs nobody out. Each copy
still remembers who signed out through it lately, and keeps refusing those.
"""

import secrets
from datetime import timedelta

from app import redis_store

# The last sessions that ended through this copy, oldest first.
ENDED_KEPT = 10_000
_ended: dict[str, None] = {}


def _key(session_id: str) -> str:
    return f"session:{session_id}"


async def start(person: str, lifetime: timedelta) -> str | None:
    """Begin a session for ``person``, such as "student 12". None when Redis can't keep it."""
    session_id = secrets.token_urlsafe(16)
    try:
        await redis_store.run(lambda redis: redis.set(_key(session_id), person, ex=lifetime))
    except redis_store.RedisUnavailable:
        return None
    return session_id


async def is_open(session_id: str | None, person: str) -> bool:
    """False when the session was ended. True when there is nothing to ask: a sign-in made
    while Redis was away has no id."""
    if session_id is None:
        return True
    if session_id in _ended:
        return False
    try:
        owner = await redis_store.run(lambda redis: redis.get(_key(session_id)))
    except redis_store.RedisUnavailable:
        return True
    return owner == person.encode()


async def end(session_id: str | None) -> None:
    if session_id is None:
        return
    _ended[session_id] = None
    if len(_ended) > ENDED_KEPT:
        del _ended[next(iter(_ended))]
    try:
        await redis_store.run(lambda redis: redis.delete(_key(session_id)))
    except redis_store.RedisUnavailable:
        pass  # The browser forgets its cookie all the same.
