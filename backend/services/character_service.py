from pathlib import Path
import shutil
from models.session import Session

UPLOAD_DIR = Path(__file__).resolve().parent.parent / 'uploads' / 'character'
BASE_SHEET_PATH = UPLOAD_DIR / 'base.pdf'
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def sanitize_filename(name: str) -> str:
    safe = ''.join(c for c in name if c.isalnum() or c in (' ', '-', '_')).strip()
    safe = safe.replace(' ', '_')
    return safe or 'Charakter'


def try_create_player_sheet_copy(session: Session, ingame_name: str) -> str | None:
    """
    Create a copy of the base PDF for the given player using naming:
    [Ingame-Name_Charakterbogen].pdf under a session-specific directory.
    Idempotent: if file already exists, return existing path.
    Returns the absolute file path string or None if base not present.
    """
    if not BASE_SHEET_PATH.exists():
        return None

    session_dir = UPLOAD_DIR / session.id
    session_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{sanitize_filename(ingame_name)}_Charakterbogen.pdf"
    player_path = session_dir / filename

    try:
        if player_path.exists():
            return str(player_path)
        shutil.copy2(BASE_SHEET_PATH, player_path)
        return str(player_path)
    except Exception:
        return None