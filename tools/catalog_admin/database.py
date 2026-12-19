import os
from pathlib import Path

from supabase import ClientOptions, create_client


class Database:
    def __init__(self):
        settings = {}
        config = Path(__file__).resolve().parents[2] / ".env.local"
        if config.exists():
            for line in config.read_text(encoding="utf-8-sig").splitlines():
                if "=" in line and not line.lstrip().startswith("#"):
                    key, value = line.split("=", 1)
                    settings[key.strip()] = value.strip().strip("\"'")
        url = os.environ.get("VITE_SUPABASE_URL") or settings.get("VITE_SUPABASE_URL")
        key = os.environ.get("VITE_SUPABASE_PUBLISHABLE_KEY") or settings.get("VITE_SUPABASE_PUBLISHABLE_KEY")
        if not url or not key:
            raise ValueError("Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.")
        self.client = create_client(url, key, options=ClientOptions(
            persist_session=False, auto_refresh_token=True,
            postgrest_client_timeout=20, postgrest_client_retry=False,
        ))

    def login(self, email, password):
        self.client.auth.sign_in_with_password({"email": email, "password": password})
        return self.snapshot()

    def snapshot(self):
        return self.client.rpc("admin_catalog_snapshot").execute().data

    def save(self, media_changes, request_changes):
        return self.client.rpc("admin_save_catalog", {
            "p_media_changes": media_changes, "p_request_changes": request_changes,
        }).execute().data
