import re
from urllib.parse import urlparse

SITE_PATH = re.compile(r"/[A-Za-z0-9][A-Za-z0-9._/#?=&-]{0,400}")


def safe_link(value: str) -> bool:
    """A path on this site (/services/x, /media/<id>) or a plain https:// address."""
    if SITE_PATH.fullmatch(value):
        return ".." not in value and "//" not in value
    parsed = urlparse(value)
    try:
        parsed.port
    except ValueError:
        return False
    return (parsed.scheme == "https" and bool(parsed.hostname) and "." in (parsed.hostname or "")
            and parsed.username is None and parsed.password is None)
