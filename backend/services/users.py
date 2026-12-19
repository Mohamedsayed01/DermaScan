"""User accounts: creation, authentication and profile management."""
from datetime import datetime, timezone

from werkzeug.security import check_password_hash, generate_password_hash

# Used to spend the same hashing time for unknown emails, so responses do not reveal which emails exist.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


class UserError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def public_user(row) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "created_at": row["created_at"],
        "last_login_at": row["last_login_at"],
    }


def find_by_id(db, user_id):
    return db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def find_by_email(db, email):
    return db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()


def create_user(db, full_name: str, email: str, password: str) -> int:
    if find_by_email(db, email) is not None:
        raise UserError("email_taken", "An account with this email already exists.", 409)
    cur = db.execute(
        "INSERT INTO users (full_name, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
        (full_name, email, generate_password_hash(password), now_iso()),
    )
    db.commit()
    return cur.lastrowid


def authenticate(db, email: str, password: str):
    row = find_by_email(db, email)
    if row is None:
        check_password_hash(_DUMMY_HASH, password)
        return None
    if not check_password_hash(row["password_hash"], password):
        return None
    return row


def mark_login(db, user_id: int) -> None:
    db.execute("UPDATE users SET last_login_at = ? WHERE id = ?", (now_iso(), user_id))
    db.commit()


def update_name(db, user_id: int, full_name: str) -> None:
    db.execute("UPDATE users SET full_name = ? WHERE id = ?", (full_name, user_id))
    db.commit()


def change_password(db, user_id: int, current_password: str, new_password: str) -> None:
    row = find_by_id(db, user_id)
    if not check_password_hash(row["password_hash"], current_password):
        raise UserError("wrong_password", "Your current password is incorrect.", 400)
    db.execute("UPDATE users SET password_hash = ? WHERE id = ?", (generate_password_hash(new_password), user_id))
    db.commit()


def delete_account(db, user_id: int, password: str) -> None:
    row = find_by_id(db, user_id)
    if row is None or not check_password_hash(row["password_hash"], password):
        raise UserError("wrong_password", "Your password is incorrect.", 400)
    # Prediction history is removed by ON DELETE CASCADE
    db.execute("DELETE FROM users WHERE id = ?", (user_id,))
    db.commit()
