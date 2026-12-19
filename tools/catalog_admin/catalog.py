from copy import deepcopy
from urllib.parse import urlsplit
import re


CATEGORIES = ("anime", "manga", "manhwa", "light_novel")
MEDIA_FIELDS = ("title", "category", "year", "img", "alternative_titles", "source_url")


def normalize_entry(values):
    if not isinstance(values, dict) or set(values) - set(MEDIA_FIELDS):
        raise ValueError("A catalog entry must contain only the supported media fields.")

    title = values.get("title", "")
    category = values.get("category", "")
    if isinstance(category, str):
        category = category.strip().lower()
    if not isinstance(title, str) or not title.strip() or category not in CATEGORIES:
        raise ValueError("A title and a valid category are required.")
    title = title.strip()
    year = values.get("year")
    if year is not None and (type(year) is not int or not 1 <= year <= 9999):
        raise ValueError(f"{title}: year must be a whole number or empty.")

    aliases = values.get("alternative_titles", [])
    if not isinstance(aliases, list) or any(not isinstance(alias, str) for alias in aliases):
        raise ValueError(f"{title}: alternative_titles must be an array of strings.")

    seen = {title.lower()}
    alternative_titles = []
    for alias in aliases:
        alias = alias.strip()
        if alias and alias.lower() not in seen:
            alternative_titles.append(alias)
            seen.add(alias.lower())

    urls = {}
    for field in ("img", "source_url"):
        value = values.get(field)
        if value is not None and not isinstance(value, str):
            raise ValueError(f"{title}: {field} must be a URL or empty.")
        value = value.strip() if value else None
        if value:
            url = urlsplit(value)
            if url.scheme != "https" or not url.hostname or url.username or url.password or any(c.isspace() for c in value):
                raise ValueError(f"{title}: {field} must be an HTTPS URL.")
            if field == "source_url" and (
                url.netloc not in ("myanimelist.net", "anilist.co")
                or url.query or url.fragment
                or not re.fullmatch(r"/(anime|manga)/[1-9][0-9]*(/[^?#\s]*)?", url.path)
            ):
                raise ValueError(f"{title}: enter a direct MyAnimeList or AniList title link.")
        urls[field] = value or None

    return {
        "title": title, "category": category, "year": year,
        "alternative_titles": alternative_titles, **urls,
    }


def entry_names(entry):
    return {name.strip().lower() for name in [entry["title"], *entry["alternative_titles"]]}


class Catalog:
    def __init__(self):
        self.load({"media": [], "requests": []})

    def load(self, snapshot):
        self.original = {row["id"]: row for row in snapshot["media"]}
        self.media = deepcopy(self.original)
        self.original_requests = {row["id"]: row for row in snapshot["requests"]}
        self.requests = deepcopy(self.original_requests)
        self.next_id = -1

    def matches(self, entry, exclude_id=None):
        names = entry_names(entry)
        return [
            row for row in self.media.values()
            if row["id"] != exclude_id and row["category"] == entry["category"]
            and (row["year"] is None or entry["year"] is None or row["year"] == entry["year"])
            and names.intersection(entry_names(row))
        ]

    def put(self, values, entry_id=None):
        entry = normalize_entry(values)
        duplicates = self.matches(entry, entry_id)
        if duplicates:
            raise ValueError("Possible duplicate: " + ", ".join(row["title"] for row in duplicates))
        if entry_id is None:
            entry_id = self.next_id
            self.next_id -= 1
        self.media[entry_id] = {**self.media.get(entry_id, {}), **entry, "id": entry_id}
        return entry_id

    def remove(self, entry_id):
        for request in self.requests.values():
            if request.get("resolved_media_id") == entry_id and request != self.original_requests[request["id"]]:
                raise ValueError("Change the staged request approval before removing its catalog entry.")
        del self.media[entry_id]

    def import_entries(self, values):
        if not isinstance(values, list):
            raise ValueError("The JSON must contain an array of catalog entries.")
        entries = [normalize_entry(entry) for entry in values]
        inserted = 0
        skipped = []
        for entry in entries:
            matches = self.matches(entry)
            if matches:
                skipped.append((entry["title"], ", ".join(row["title"] for row in matches)))
            else:
                self.put(entry)
                inserted += 1
        return inserted, skipped

    def review(self, request_id, status, media_id=None):
        if status == "approved" and media_id not in self.media:
            raise ValueError("Choose a catalog entry before approving the request.")
        row = self.requests[request_id]
        row["status"] = status
        row["resolved_media_id"] = media_id if status == "approved" else None

    def changes(self):
        media_changes = []
        for entry_id, before in self.original.items():
            entry = self.media.get(entry_id)
            if entry is None:
                media_changes.append({"id": entry_id, "operation": "delete", "before": before})
            elif entry != before:
                values = {key: entry[key] for key in MEDIA_FIELDS if entry[key] != before[key]}
                media_changes.append({"id": entry_id, "operation": "update", "before": before, "values": values})
        for entry_id, entry in self.media.items():
            if entry_id < 0:
                media_changes.append({
                    "id": entry_id, "operation": "insert",
                    "values": {key: entry[key] for key in MEDIA_FIELDS},
                })

        request_changes = []
        for request_id, before in self.original_requests.items():
            row = self.requests[request_id]
            if row != before:
                request_changes.append({
                    "id": request_id, "before_status": before["status"],
                    "before_media_id": before.get("resolved_media_id"),
                    "status": row["status"], "media_id": row.get("resolved_media_id"),
                })
        return media_changes, request_changes

    def dirty(self):
        return any(self.changes())
