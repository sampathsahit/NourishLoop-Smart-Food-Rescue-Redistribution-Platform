"""Optional configurable Email (SMTP) and SMS provider adapter.

Never claims a message was sent unless an external provider confirms delivery.
"""
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import get_settings

logger = logging.getLogger("nourishloop.messaging")


def send_email_if_configured(to_email: str, subject: str, body: str) -> dict[str, object]:
    settings = get_settings()
    if not settings.SMTP_HOST.strip() or not settings.SMTP_FROM_EMAIL.strip():
        return {"sent": False, "provider": "unconfigured", "reason": "SMTP provider is not configured."}
    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = settings.SMTP_FROM_EMAIL.strip()
        msg["To"] = to_email
        msg.set_content(body)
        with smtplib.SMTP(settings.SMTP_HOST.strip(), settings.SMTP_PORT, timeout=10) as smtp:
            smtp.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return {"sent": True, "provider": "smtp"}
    except Exception as exc:
        logger.warning("SMTP delivery failed (%s)", type(exc).__name__)
        return {"sent": False, "provider": "smtp", "reason": f"SMTP send failed: {type(exc).__name__}"}


def send_sms_if_configured(phone: str, message: str) -> dict[str, object]:
    settings = get_settings()
    if not settings.SMS_PROVIDER.strip():
        return {"sent": False, "provider": "unconfigured", "reason": "SMS provider is not configured."}
    logger.info("SMS provider '%s' configured but adapter requires provider API keys.", settings.SMS_PROVIDER)
    return {
        "sent": False,
        "provider": settings.SMS_PROVIDER.strip(),
        "reason": "SMS provider adapter requires live account credentials.",
    }
