from sqlalchemy.orm import Session
from app.models.engagement import Notification


def notify(db: Session, user_id: int, type_: str, title: str, body: str) -> None:
    """Adds a notification. The caller commits."""
    db.add(Notification(user_id=user_id, type=type_, title=title[:150], body=body[:400]))