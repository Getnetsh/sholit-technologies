"""Branded email templates for sholit.com.

Every template returns a subject, an HTML body, and a plain-text body. The HTML follows
email-client rules that keep messages out of junk folders and readable everywhere:
table layout, inline styles, a 600px column, hidden preheader text, a real text part,
no remote images (the wordmark is text), and a clear sender and footer.
"""

from dataclasses import dataclass
from html import escape

BRAND = "Sholit Technologies"
SITE = "https://sholit.com"
NAVY = "#0b1f3f"
NAVY_SOFT = "#13305c"
ORANGE = "#ff8a00"
INK = "#1d2939"
MUTED = "#5b6b82"
PAPER = "#f3f6fb"
LINE = "#e3e9f2"


@dataclass(frozen=True)
class Email:
    subject: str
    html: str
    text: str


@dataclass(frozen=True)
class TemplateInfo:
    key: str
    name: str
    purpose: str
    kind: str  # "transactional" (account and service messages) or "broadcast" (announcements, marketing)


TEMPLATES = (
    TemplateInfo("password_reset", "Password reset", "Sent when someone asks to reset their password.", "transactional"),
    TemplateInfo("account_invite", "New account / invitation", "Sent when an administrator creates an account.", "transactional"),
    TemplateInfo("temporary_password", "Temporary password", "Sent separately after the welcome email, or when an administrator resets a password.", "transactional"),
    TemplateInfo("password_changed", "Password changed", "Security notice after a password is changed.", "transactional"),
    TemplateInfo("email_changed", "Sign-in email changed", "Security notice sent to the old address after an email change.", "transactional"),
    TemplateInfo("inquiry_receipt", "Inquiry received", "Confirms to a visitor that their message or project request arrived.", "transactional"),
    TemplateInfo("staff_inquiry_alert", "New inquiry alert (staff)", "Tells the Sholit team a new message or project request arrived.", "transactional"),
    TemplateInfo("application_receipt", "Job application received", "Confirms that a job application was received.", "transactional"),
    TemplateInfo("application_decision", "Job application decision", "Tells applicants the outcome of their review.", "transactional"),
    TemplateInfo("staff_application_alert", "New job application (staff)", "Links staff to the applications inbox.", "transactional"),
    TemplateInfo("announcement", "Announcement", "Product news, service updates, maintenance notices.", "broadcast"),
    TemplateInfo("marketing", "Newsletter / marketing", "Promotions and newsletters; always carries an unsubscribe link.", "broadcast"),
)
TEMPLATE_KEYS = frozenset(item.key for item in TEMPLATES)


def _paragraphs(text: str) -> str:
    blocks = [block.strip() for block in text.replace("\r\n", "\n").split("\n\n") if block.strip()]
    return "".join(
        f'<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:{INK};">{escape(block).replace(chr(10), "<br>")}</p>'
        for block in blocks
    )


def _button(label: str, url: str) -> str:
    return f'''
<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 24px;">
  <tr><td align="center" bgcolor="{ORANGE}" style="border-radius:10px;">
    <a href="{escape(url, quote=True)}" target="_blank" rel="noopener"
       style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:700;line-height:20px;color:#ffffff;text-decoration:none;border-radius:10px;">{escape(label)}</a>
  </td></tr>
</table>'''


def _fallback_link(url: str) -> str:
    safe = escape(url, quote=True)
    return (f'<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:{MUTED};">If the button does not work, copy this '
            f'address into your browser:<br><a href="{safe}" style="color:{NAVY_SOFT};word-break:break-all;">{escape(url)}</a></p>')


def _details(rows: list[tuple[str, str]]) -> str:
    cells = "".join(
        f'<tr><td style="padding:8px 12px 8px 0;font-size:14px;color:{MUTED};white-space:nowrap;vertical-align:top;">{escape(label)}</td>'
        f'<td style="padding:8px 0;font-size:15px;font-weight:700;color:{INK};word-break:break-all;">{escape(value)}</td></tr>'
        for label, value in rows
    )
    return (f'<table role="presentation" cellspacing="0" cellpadding="0" border="0" '
            f'style="margin:0 0 20px;border-top:1px solid {LINE};border-bottom:1px solid {LINE};">{cells}</table>')


def _code_box(label: str, value: str) -> str:
    return (f'<p style="margin:0 0 6px;font-size:13px;font-weight:700;color:{MUTED};">{escape(label)}</p>'
            f'<p style="margin:0 0 22px;padding:14px 18px;background:#f4f6fb;border:1px solid {LINE};border-radius:10px;'
            f'font-family:Consolas,Menlo,monospace;font-size:22px;font-weight:700;letter-spacing:2px;color:{NAVY};">{escape(value)}</p>')


def _steps(steps: list[str]) -> str:
    items = "".join(f'<li style="margin:0 0 8px;">{escape(step)}</li>' for step in steps)
    return (f'<p style="margin:0 0 8px;font-size:16px;font-weight:700;color:{INK};">What to do next</p>'
            f'<ol style="margin:0 0 20px;padding-left:22px;font-size:15px;line-height:24px;color:{INK};">{items}</ol>')


def _notice(text: str) -> str:
    return (f'<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 20px;">'
            f'<tr><td style="padding:14px 16px;background:#fff7ec;border-left:4px solid {ORANGE};border-radius:8px;'
            f'font-size:14px;line-height:22px;color:{INK};">{text}</td></tr></table>')


def _layout(*, preheader: str, eyebrow: str, title: str, body: str, footer_note: str, unsubscribe_url: str | None = None) -> str:
    unsubscribe = (f' · <a href="{escape(unsubscribe_url, quote=True)}" style="color:{MUTED};text-decoration:underline;">Unsubscribe</a>'
                   if unsubscribe_url else "")
    return f'''<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<title>{escape(title)}</title>
<style>
  @media (max-width:620px) {{ .container {{ width:100% !important; }} .pad {{ padding-left:22px !important; padding-right:22px !important; }} h1 {{ font-size:24px !important; line-height:32px !important; }} }}
</style>
</head>
<body style="margin:0;padding:0;background:{PAPER};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">{escape(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:{PAPER};">
<tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" class="container" width="600" cellspacing="0" cellpadding="0" border="0" style="width:600px;max-width:600px;font-family:Arial,Helvetica,sans-serif;">
    <tr><td class="pad" style="padding:0 8px 18px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
        <td style="width:34px;height:34px;background:{ORANGE};border-radius:9px;text-align:center;vertical-align:middle;font-size:20px;font-weight:800;color:#ffffff;">S</td>
        <td style="padding-left:10px;font-size:19px;font-weight:800;color:{NAVY};letter-spacing:-.2px;">Sholit <span style="font-weight:400;color:{MUTED};font-size:14px;">Technologies</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:{NAVY};background-image:linear-gradient(135deg,{NAVY},{NAVY_SOFT});border-radius:16px 16px 0 0;" class="pad">
      <div style="padding:30px 36px 28px;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:{ORANGE};">{escape(eyebrow)}</p>
        <h1 style="margin:0;font-size:28px;line-height:36px;font-weight:800;color:#ffffff;">{escape(title)}</h1>
      </div>
    </td></tr>
    <tr><td class="pad" style="background:#ffffff;padding:32px 36px 12px;border-left:1px solid {LINE};border-right:1px solid {LINE};">
      {body}
    </td></tr>
    <tr><td class="pad" style="background:#ffffff;padding:4px 36px 30px;border:1px solid {LINE};border-top:0;border-radius:0 0 16px 16px;">
      <p style="margin:0;padding-top:18px;border-top:1px solid {LINE};font-size:14px;line-height:22px;color:{INK};">The {BRAND} team</p>
    </td></tr>
    <tr><td class="pad" style="padding:22px 36px 8px;font-size:12px;line-height:19px;color:{MUTED};text-align:center;">
      {footer_note}<br>
      <a href="{SITE}" style="color:{MUTED};text-decoration:underline;">sholit.com</a> · {BRAND} PLC{unsubscribe}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>'''


def _text(*parts: str) -> str:
    return "\n\n".join(part.strip() for part in parts if part and part.strip()) + f"\n\n— The {BRAND} team\n{SITE}\n"


def inquiry_reply(*, subject: str, message: str, name: str, reference: str) -> Email:
    greeting = f"Hello {name.strip() or 'there'},"
    body = _paragraphs(f"{greeting}\n\n{message}") + _notice(
        f"Regarding your inquiry: <strong>{escape(reference)}</strong>"
    )
    return Email(
        subject=subject,
        html=_layout(
            preheader=message[:110],
            eyebrow="Reply from Sholit Technologies",
            title=subject,
            body=body,
            footer_note="You received this because you contacted Sholit Technologies.",
        ),
        text=_text(greeting, message, f"Regarding your inquiry: {reference}"),
    )


def inquiry_reply_received(*, reference: str) -> Email:
    short_reference = reference.split("-")[0].upper()
    url = f"{SITE}/admin#inquiry-{escape(reference, quote=True)}"
    body = (
        _paragraphs(f"A visitor has replied to inquiry #{short_reference}.")
        + _button("View inquiry and reply", url)
    )
    return Email(
        subject=f"New reply to inquiry #{short_reference}",
        html=_layout(
            preheader="A visitor replied to an inquiry.",
            eyebrow="Inquiry update",
            title="A visitor replied",
            body=body,
            footer_note="You received this because your team handles Sholit inquiries.",
        ),
        text=_text(
            f"A visitor has replied to inquiry #{short_reference}.",
            f"View the inquiry and reply: {url}",
        ),
    )


def render(key: str, context: dict) -> Email:
    """Render a template. Missing context values fall back to safe sample text (used for previews)."""
    name = (context.get("name") or "there").strip()
    hello = f"Hello {name},"
    if key == "password_reset":
        url = context.get("url") or f"{SITE}/admin/set-password?token=sample"
        minutes = int(context.get("minutes") or 60)
        body = (_paragraphs(f"{hello}\n\nWe received a request to reset the password for your Sholit account. "
                            f"Choose a new password with the button below. The link works once and expires in {minutes} minutes.")
                + _button("Reset my password", url) + _fallback_link(url)
                + _notice("<strong>Didn’t ask for this?</strong> You can safely ignore this email. Your password stays the same "
                          "and nobody can change it without this link."))
        return Email(
            subject="Reset your Sholit password",
            html=_layout(preheader=f"Use this link within {minutes} minutes to choose a new password.", eyebrow="Account security",
                         title="Reset your password", body=body,
                         footer_note="You received this because a password reset was requested for your account."),
            text=_text(hello, f"We received a request to reset the password for your Sholit account. Open this link within {minutes} minutes "
                       f"to choose a new password (it works once):\n{url}",
                       "Didn’t ask for this? Ignore this email. Your password stays the same."),
        )
    if key == "account_invite":
        url = context.get("url") or f"{SITE}/admin"
        role = (context.get("role") or "staff member").replace("_", " ")
        email = context.get("email") or "you@example.com"
        body = (_paragraphs(f"{hello}\n\nAn administrator has created your Sholit staff account with the role {role}.")
                + _details([("User ID (sign-in email)", email), ("Role", role), ("Sign-in page", url)])
                + _paragraphs("Your temporary password arrives in a separate email. Use it to sign in once, "
                              "then choose your own password right away.")
                + _button("Go to the sign-in page", url) + _fallback_link(url)
                + _notice("For your security, Sholit will never ask for your password by phone or chat. "
                          "Didn’t expect this account? Reply to this email."))
        return Email(
            subject="Your Sholit account is ready",
            html=_layout(preheader="Your user ID and sign-in link. Your temporary password follows in a second email.",
                         eyebrow="Welcome aboard", title="Your account is ready", body=body,
                         footer_note="You received this because an administrator created an account for this address."),
            text=_text(hello, f"An administrator has created your Sholit staff account with the role {role}.",
                       f"User ID (sign-in email): {email}\nRole: {role}\nSign-in page: {url}",
                       "Your temporary password arrives in a separate email. Use it to sign in once, then choose your own password right away.",
                       "Sholit will never ask for your password by phone or chat. Didn’t expect this account? Reply to this email."),
        )
    if key == "temporary_password":
        url = context.get("url") or f"{SITE}/admin"
        email = context.get("email") or "you@example.com"
        password = context.get("password") or "abcd-EFGH-2345-wxyz"
        reset = bool(context.get("reset"))
        intro = ("An administrator has set a new temporary password for your Sholit account."
                 if reset else "Here is the temporary password for your new Sholit account.")
        steps = [
            f"Open the sign-in page: {url}",
            f"Sign in with your user ID {email} and the temporary password above.",
            "You’ll go straight to My account. Choose your own password of at least 12 characters.",
            "Delete this email. The temporary password stops working once you change it.",
        ]
        body = (_paragraphs(f"{hello}\n\n{intro}")
                + _code_box("Temporary password", password)
                + _steps(steps)
                + _button("Sign in and change my password", url)
                + _notice("<strong>Keep it private.</strong> Don’t forward this email or share the password. "
                          "Until you change it, the temporary password only lets you choose a new one. "
                          "Didn’t expect this? Contact a Sholit administrator right away."))
        return Email(
            subject="Your temporary Sholit password",
            html=_layout(preheader="Sign in once with this password, then choose your own.", eyebrow="Account security",
                         title="Your temporary password", body=body,
                         footer_note="You received this because an administrator set a temporary password for your account."),
            text=_text(hello, intro, f"Temporary password: {password}",
                       "What to do next:\n" + "\n".join(f"{index}. {step}" for index, step in enumerate(steps, start=1)),
                       "Keep it private. Don’t forward this email or share the password. Didn’t expect this? Contact a Sholit administrator right away."),
        )
    if key == "password_changed":
        when = context.get("when") or "just now"
        body = (_paragraphs(f"{hello}\n\nThe password for your Sholit account was changed {when}. "
                            "All other signed-in sessions have been signed out.")
                + _notice("<strong>Wasn’t you?</strong> Reply to this email or contact a Sholit administrator right away "
                          "so we can secure your account."))
        return Email(
            subject="Your Sholit password was changed",
            html=_layout(preheader="If you made this change, no action is needed.", eyebrow="Security notice",
                         title="Your password was changed", body=body,
                         footer_note="This is a security notice about your account. It cannot be turned off."),
            text=_text(hello, f"The password for your Sholit account was changed {when}. Other sessions were signed out.",
                       "Wasn’t you? Reply to this email or contact a Sholit administrator right away."),
        )
    if key == "email_changed":
        new_email = context.get("new_email") or "new-address@example.com"
        body = (_paragraphs(f"{hello}\n\nThe sign-in email for your Sholit account was changed to {new_email}. "
                            "From now on, use the new address to sign in and receive account messages.")
                + _notice("<strong>Didn’t request this?</strong> Reply to this email straight away and a Sholit administrator will "
                          "restore your account."))
        return Email(
            subject="Your Sholit sign-in email was changed",
            html=_layout(preheader=f"Your account now uses {new_email}.", eyebrow="Security notice",
                         title="Your sign-in email changed", body=body,
                         footer_note="We send this to your previous address so you always know about changes to your account."),
            text=_text(hello, f"The sign-in email for your Sholit account was changed to {new_email}.",
                       "Didn’t request this? Reply to this email straight away."),
        )
    if key == "inquiry_receipt":
        reference = str(context.get("reference") or "SH-0000")
        topic = context.get("topic") or "message"
        body = (_paragraphs(f"{hello}\n\nThank you for contacting Sholit Technologies. We received your {topic} and a member of "
                            "our team will reply within two business days.")
                + _notice(f"Your reference: <strong style=\"font-family:Consolas,Menlo,monospace;\">{escape(reference)}</strong><br>"
                          "Mention it if you write to us about this request.")
                + _paragraphs("In the meantime, you can explore our services and recent work.")
                + _button("Explore Sholit", f"{SITE}/services"))
        return Email(
            subject=f"We received your {topic} · Ref {reference}",
            html=_layout(preheader="Thanks for reaching out. We’ll reply within two business days.", eyebrow="Message received",
                         title="Thanks, we’ve got it", body=body,
                         footer_note="You received this because you contacted Sholit Technologies through sholit.com."),
            text=_text(hello, f"Thank you for contacting Sholit Technologies. We received your {topic} and will reply within two "
                       f"business days.\nYour reference: {reference}"),
        )
    if key == "staff_inquiry_alert":
        reference = str(context.get("reference") or "00000000-0000-0000-0000-000000000000")
        topic = context.get("topic") or "project inquiry"
        url = context.get("url") or f"{SITE}/admin"
        body = (_paragraphs(f"A new {topic} arrived on sholit.com. Open the staff inbox to read it and reply.")
                + _notice(f"Reference: <strong style=\"font-family:Consolas,Menlo,monospace;\">{escape(reference)}</strong>")
                + _button("Open the staff inbox", url))
        return Email(
            subject=f"New {topic} on sholit.com",
            html=_layout(preheader="Reply within two business days to keep our promise to visitors.", eyebrow="Staff alert",
                         title=f"New {topic}", body=body,
                         footer_note="Internal notification for the Sholit team. Message contents stay in the staff inbox."),
            text=_text(f"A new {topic} arrived on sholit.com.\nReference: {reference}\nOpen the staff inbox: {url}"),
        )
    if key == "application_decision":
        reference = str(context.get("reference") or "APP-2027-0001")
        job_title = " ".join((context.get("job_title") or "the advertised role").split())
        accepted = context.get("outcome") == "accepted"
        title = "Your application was accepted" if accepted else "Update on your application"
        message = (
            f"Thank you for applying for {job_title}. Your application has been accepted. "
            "Our hiring team will contact you about the next steps."
            if accepted else
            f"Thank you for applying for {job_title}. After reviewing your application, we have decided not to move forward."
        )
        return Email(
            subject=f"{title} [{reference}] · {job_title}",
            html=_layout(preheader=f"{title} · Ref {reference}", eyebrow="Careers", title=title,
                         body=_paragraphs(message) + _code_box("Application reference", reference),
                         footer_note="You received this because you applied for a job at Sholit Technologies."),
            text=_text(message, f"Application reference: {reference}"),
        )
    if key in {"application_receipt", "staff_application_alert"}:
        reference = str(context.get("reference") or "APP-2027-0001")
        staff_alert = key == "staff_application_alert"
        job_title = " ".join((context.get("job_title") or "").split())
        applicant_name = " ".join((context.get("applicant_name") or "").split())
        detail_id = str(context.get("submission_id") or "").strip()
        if staff_alert:
            title = "New job application"
            subject_parts = [f"New Job Application [{reference}]"]
            if job_title:
                subject_parts.append(job_title)
            if applicant_name:
                subject_parts.append(applicant_name)
            subject = " · ".join(subject_parts)
            message = (
                f"A new job application for {job_title} is ready for review in the staff inbox."
                if job_title else
                "A new job application is available for review in the staff inbox."
            )
            url = f"{SITE}/admin/applications?reference={escape(detail_id, quote=True)}" if detail_id else f"{SITE}/admin/applications"
            rows = [("Reference number", reference)]
            if job_title:
                rows.append(("Position", job_title))
            if applicant_name:
                rows.append(("Applicant", applicant_name))
            body = _paragraphs(message) + _details(rows) + _button("Review application", url)
            text_parts = [
                message,
                f"Reference: {reference}"
                + (f"\nPosition: {job_title}" if job_title else "")
                + (f"\nApplicant: {applicant_name}" if applicant_name else ""),
                f"Review applications: {url}",
            ]
            return Email(
                subject=subject,
                html=_layout(preheader=f"New application {reference}" + (f" for {job_title}" if job_title else ""),
                             eyebrow="Careers · Staff alert", title=title, body=body,
                             footer_note="Internal notification for Sholit staff."),
                text=_text(*text_parts),
            )

        display_role = job_title or "the advertised role"
        greeting = f"Hello {applicant_name.split()[0]}," if applicant_name else "Hello,"
        title = "Application received"
        message = (
            f"Thank you for applying to Sholit Technologies. We have received your application for {display_role}. "
            "Keep the reference number below to track or cite your application when following up with our team."
        )
        subject = f"Application Received [{reference}] · {display_role}"
        body = (
            _paragraphs(f"{greeting}\n\n{message}")
            + _code_box("Application reference number", reference)
            + _details([("Position", display_role), ("Reference number", reference)])
            + _notice("Please include your reference number in any follow-up communication regarding this position.")
        )
        return Email(
            subject=subject,
            html=_layout(preheader=f"We received your application for {display_role} (Ref: {reference}).",
                         eyebrow="Careers", title=title, body=body,
                         footer_note="You received this because you submitted a job application to Sholit Technologies."),
            text=_text(
                greeting,
                message,
                f"Position: {display_role}\nApplication reference: {reference}",
            ),
        )
    if key in {"announcement", "marketing"}:
        broadcast = key == "marketing"
        headline = (context.get("headline") or ("Introducing our latest product" if broadcast else "An update from Sholit")).strip()
        default_message = ("We’ve been building something we think you’ll love. Here’s a quick look at what’s new "
                           "and how it can help your team work faster." if broadcast else
                           "We’re sharing an important update about Sholit products and services.")
        message = (context.get("body") or default_message).strip()
        subject = (context.get("subject") or headline).strip()
        cta_label = (context.get("cta_label") or "").strip()
        cta_url = (context.get("cta_url") or "").strip()
        unsubscribe_url = context.get("unsubscribe_url") or "mailto:hello@sholit.com?subject=Unsubscribe"
        body = _paragraphs(f"{hello}\n\n{message}")
        if cta_label and cta_url:
            body += _button(cta_label, cta_url)
        return Email(
            subject=subject,
            html=_layout(preheader=(context.get("preheader") or message[:110]).strip(),
                         eyebrow="From the Sholit team" if broadcast else "Announcement", title=headline, body=body,
                         footer_note=("You’re receiving this because you asked to hear from Sholit Technologies."
                                      if broadcast else "You’re receiving this service announcement as a Sholit user or contact."),
                         unsubscribe_url=unsubscribe_url if broadcast else None),
            text=_text(hello, headline, message, f"{cta_label}: {cta_url}" if cta_label and cta_url else "",
                       f"Unsubscribe: {unsubscribe_url}" if broadcast else ""),
        )
    raise KeyError(key)
