from pathlib import Path
import shutil
from .session_service import SessionService  # only for type hints if needed
from models.session import Session

UPLOAD_DIR = Path(__file__).resolve().parent.parent / 'uploads' / 'character'
BASE_SHEET_PATH = UPLOAD_DIR / 'base.pdf'
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def try_create_player_sheet_copy(session: Session, player_id: str) -> str | None:
    """
    Create a copy of the base PDF for the given player, if the base exists.
    Returns the relative file path string or None if base not present.
    """
    if not BASE_SHEET_PATH.exists():
        return None
    player_path = UPLOAD_DIR / f"{session.id}_{player_id}.pdf"
    try:
        shutil.copy2(BASE_SHEET_PATH, player_path)
        # return relative path from backend root for reference storage
        return str(player_path)
    except Exception:
        return None