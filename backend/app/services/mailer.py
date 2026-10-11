import httpx

from app.core.config import settings


def send_email(to: str, subject: str, text: str) -> None:
    """Sends an email with Resend. Without an API key, prints it in the backend terminal."""
    if not settings.resend_api_key:
        print(f"\n--- EMAIL (not sent: no email provider set) ---\nTo: {to}\n"
              f"Subject: {subject}\n\n{text}\n------------------------------\n", flush=True)
        return
    try:
        httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {settings.resend_api_key}"},
            json={"from": settings.mail_from, "to": [to], "subject": subject, "text": text},
            timeout=8.0,
        )
    except httpx.HTTPError:
        print("Could not send the email", flush=True)