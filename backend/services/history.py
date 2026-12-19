"""Prediction history. Stores results and basic image metadata only, never the image itself."""
import math

from backend.services.users import now_iso


def record(db, user_id: int, body: dict, threshold: float, width: int, height: int, file_size: int) -> None:
    db.execute(
        """
        INSERT INTO predictions
            (user_id, prediction, confidence, low_confidence, threshold, image_width, image_height, file_size, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            user_id,
            body["prediction"],
            body["confidence"],
            1 if body["low_confidence"] else 0,
            threshold,
            width,
            height,
            file_size,
            now_iso(),
        ),
    )
    db.commit()


def _item(row) -> dict:
    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "prediction": row["prediction"],
        "confidence": row["confidence"],
        "low_confidence": bool(row["low_confidence"]),
        "threshold": row["threshold"],
        "image": {"width": row["image_width"], "height": row["image_height"], "size_bytes": row["file_size"]},
    }


def list_page(db, user_id: int, page: int, per_page: int) -> dict:
    total = db.execute("SELECT COUNT(*) FROM predictions WHERE user_id = ?", (user_id,)).fetchone()[0]
    pages = max(1, math.ceil(total / per_page))
    page = min(max(1, page), pages)
    rows = db.execute(
        "SELECT * FROM predictions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
        (user_id, per_page, (page - 1) * per_page),
    ).fetchall()
    return {
        "items": [_item(r) for r in rows],
        "total": total,
        "page": page,
        "pages": pages,
        "per_page": per_page,
    }


def summary(db, user_id: int) -> dict:
    total = db.execute("SELECT COUNT(*) FROM predictions WHERE user_id = ?", (user_id,)).fetchone()[0]
    low = db.execute(
        "SELECT COUNT(*) FROM predictions WHERE user_id = ? AND low_confidence = 1", (user_id,)
    ).fetchone()[0]
    avg = db.execute(
        "SELECT AVG(confidence) FROM predictions WHERE user_id = ? AND low_confidence = 0", (user_id,)
    ).fetchone()[0]
    by_condition = {
        r["prediction"]: r["n"]
        for r in db.execute(
            "SELECT prediction, COUNT(*) AS n FROM predictions WHERE user_id = ? AND low_confidence = 0 GROUP BY prediction",
            (user_id,),
        ).fetchall()
    }
    last = db.execute(
        "SELECT created_at FROM predictions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1", (user_id,)
    ).fetchone()
    top = max(by_condition, key=by_condition.get) if by_condition else None
    return {
        "total": total,
        "confident": total - low,
        "low_confidence": low,
        "average_confidence": round(avg, 4) if avg is not None else None,
        "by_condition": by_condition,
        "top_condition": top,
        "last_analysis_at": last["created_at"] if last else None,
    }


def delete_one(db, user_id: int, item_id: int) -> bool:
    cur = db.execute("DELETE FROM predictions WHERE id = ? AND user_id = ?", (item_id, user_id))
    db.commit()
    return cur.rowcount > 0


def clear(db, user_id: int) -> int:
    cur = db.execute("DELETE FROM predictions WHERE user_id = ?", (user_id,))
    db.commit()
    return cur.rowcount
