import json
import tkinter as tk
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tkinter import filedialog, messagebox, ttk
import webbrowser

from catalog import Catalog, MEDIA_FIELDS
from covers import Covers
from database import Database
from dialogs import ChooseEntryDialog, LoginDialog, MediaDialog, ReportDialog
from theme import TEXT_OPTIONS, apply_theme, row_tag, style_rows


class CatalogAdmin:
    def __init__(self, root):
        self.root = root
        self.root.title("AniTier — Catalog administration")
        self.root.geometry("1230x790")
        self.root.minsize(900, 570)
        self.root.protocol("WM_DELETE_WINDOW", self.close)
        self.catalog = Catalog()
        self.database = None
        self.executor = ThreadPoolExecutor(max_workers=1)
        self.busy = False
        self.cover_load_job = None
        self.media_order = ("title", False)
        self.query = tk.StringVar()
        self.category = tk.StringVar(value="All")
        self.request_status = tk.StringVar(value="pending")
        self.connection_status = tk.StringVar(value="Sign in with your AniTier administrator account.")
        self.count_status = tk.StringVar()
        self.buttons = []

        apply_theme(root)

        toolbar = ttk.Frame(root, padding=(14, 12))
        toolbar.pack(fill="x")
        ttk.Label(toolbar, text="AniTier", style="Brand.TLabel", font=("Segoe UI", 15, "bold")).pack(side="left", padx=(0, 18))
        self.login_button = ttk.Button(toolbar, text="Log in", command=self.login, style="Accent.TButton")
        self.login_button.pack(side="left", padx=(0, 6))
        self.button(toolbar, "Update", self.refresh)
        self.save_button = self.button(toolbar, "Save to Supabase", self.save, style="Accent.TButton")
        self.button(toolbar, "Discard changes", self.discard)
        ttk.Label(toolbar, textvariable=self.connection_status, style="Muted.TLabel", wraplength=380).pack(side="left", padx=10)

        ttk.Label(root, textvariable=self.count_status, padding=(14, 10), style="Muted.TLabel").pack(side="bottom", fill="x")
        self.tabs = ttk.Notebook(root)
        self.tabs.pack(fill="both", expand=True, padx=14)
        self.catalog_tab = ttk.Frame(self.tabs, padding=12)
        self.request_tab = ttk.Frame(self.tabs, padding=12)
        self.tabs.add(self.catalog_tab, text="Catalog")
        self.tabs.add(self.request_tab, text="Requests")

        self.build_catalog()
        self.build_requests()
        self.covers = Covers(root, self.media_tree, self.catalog)
        self.tabs.bind("<<NotebookTabChanged>>", lambda event: self.schedule_covers())
        self.update_buttons()
        self.render()

    def button(self, parent, text, command, style="TButton"):
        button = ttk.Button(parent, text=text, command=command, style=style)
        button.pack(side="left", padx=(0, 6))
        self.buttons.append(button)
        return button

    def tree(self, parent, columns, style, show="headings", scroll_callback=None):
        frame = ttk.Frame(parent)
        frame.pack(fill="both", expand=True)
        tree = ttk.Treeview(frame, columns=columns, selectmode="browse", show=show, style=style)
        vertical = ttk.Scrollbar(frame, command=tree.yview)
        horizontal = ttk.Scrollbar(frame, orient="horizontal", command=tree.xview)
        def moved(first, last):
            vertical.set(first, last)
            if scroll_callback:
                scroll_callback()
        tree.configure(yscrollcommand=moved, xscrollcommand=horizontal.set)
        tree.grid(row=0, column=0, sticky="nsew")
        vertical.grid(row=0, column=1, sticky="ns")
        horizontal.grid(row=1, column=0, sticky="ew")
        frame.rowconfigure(0, weight=1)
        frame.columnconfigure(0, weight=1)
        return tree

    def build_catalog(self):
        bar = ttk.Frame(self.catalog_tab)
        bar.pack(fill="x", pady=(0, 8))
        ttk.Label(bar, text="Search").pack(side="left")
        ttk.Entry(bar, textvariable=self.query, width=32).pack(side="left", padx=6)
        ttk.Combobox(bar, textvariable=self.category, values=("All", "Anime", "Manga", "Manhwa", "Light Novel"),
                     state="readonly", width=11).pack(side="left", padx=(0, 8))
        actions = ttk.Frame(self.catalog_tab)
        actions.pack(fill="x", pady=(0, 10))
        self.button(actions, "Add", self.add, style="Accent.TButton")
        self.button(actions, "Edit", self.edit)
        self.button(actions, "Remove", self.remove, style="Danger.TButton")
        self.button(actions, "Import JSON", self.import_json)
        self.button(actions, "Copy all titles", self.copy_titles)
        self.button(actions, "Open source", self.open_source)
        self.media_tree = self.tree(self.catalog_tab, ("year", "category", "aliases", "source", "change"),
                                    "Catalog.Treeview", show="tree headings", scroll_callback=self.schedule_covers)
        self.media_tree.heading("#0", text="Cover / Title ▲", command=lambda: self.sort_media("title"), anchor="w")
        self.media_tree.column("#0", width=320, minwidth=190)
        columns = (
            ("year", "Year", 65), ("category", "Category", 90), ("aliases", "Alternative titles", 260),
            ("source", "Source URL", 285), ("change", "Local change", 115),
        )
        for key, label, width in columns:
            alignment = "center" if key in ("year", "category", "change") else "w"
            self.media_tree.heading(key, text=label, command=lambda key=key: self.sort_media(key), anchor=alignment)
            self.media_tree.column(key, width=width, minwidth=width if key in ("year", "category", "change") else 55, anchor=alignment)
        style_rows(self.media_tree)
        self.media_tree.bind("<Double-1>", lambda event: self.edit() if self.media_tree.identify_row(event.y) else None)
        self.media_tree.bind("<Configure>", lambda event: self.schedule_covers())
        self.query.trace_add("write", lambda *_: self.render_media())
        self.category.trace_add("write", lambda *_: self.render_media())

    def build_requests(self):
        bar = ttk.Frame(self.request_tab)
        bar.pack(fill="x", pady=(0, 8))
        ttk.Label(bar, text="Status").pack(side="left")
        ttk.Combobox(bar, textvariable=self.request_status, state="readonly", width=12,
                     values=("pending", "approved", "declined", "all")).pack(side="left", padx=6)
        actions = ttk.Frame(self.request_tab)
        actions.pack(fill="x", pady=(0, 10))
        self.button(actions, "Create entry", self.create_from_request, style="Accent.TButton")
        self.button(actions, "Approve with existing", self.approve_existing)
        self.button(actions, "Decline", lambda: self.review_request("declined"), style="Danger.TButton")
        self.button(actions, "Mark pending", lambda: self.review_request("pending"))
        self.button(actions, "Open source", lambda: self.open_request_link("source_url"))
        self.button(actions, "Open cover", lambda: self.open_request_link("img"))
        self.request_tree = self.tree(self.request_tab, ("username", "title", "category", "year", "status", "date"),
                                      "Request.Treeview")
        for key, label, width in (
            ("username", "User", 150), ("title", "Title / source URL", 420), ("category", "Category", 100),
            ("year", "Year", 65), ("status", "Status", 130), ("date", "Submitted", 110),
        ):
            alignment = "w" if key in ("username", "title") else "center"
            self.request_tree.heading(key, text=label, anchor=alignment)
            self.request_tree.column(key, width=width, minwidth=55, anchor=alignment)
        style_rows(self.request_tree)
        detail = ttk.LabelFrame(self.request_tab, text="Request details", padding=6)
        detail.pack(fill="x", pady=(8, 0))
        self.request_details = tk.Text(detail, height=8, wrap="word", state="disabled", padx=10, pady=8, **TEXT_OPTIONS)
        self.request_details.pack(fill="both", expand=True)
        self.request_tree.bind("<<TreeviewSelect>>", lambda event: self.show_request())
        self.request_status.trace_add("write", lambda *_: self.render_requests())

    def update_buttons(self):
        connected = self.database is not None
        for button in self.buttons:
            button.configure(state="normal" if connected and not self.busy else "disabled")
        self.login_button.configure(state="normal" if not connected and not self.busy else "disabled")
        self.save_button.configure(state="normal" if connected and not self.busy and self.catalog.dirty() else "disabled")

    def run_task(self, text, work, done):
        if self.busy:
            return
        self.busy = True
        self.connection_status.set(text)
        self.update_buttons()
        future = self.executor.submit(work)

        def finish():
            if not future.done():
                self.root.after(80, finish)
                return
            self.busy = False
            try:
                done(future.result())
                self.connection_status.set("Connected to Supabase.")
            except Exception as error:
                self.connection_status.set("Operation failed. Local changes are kept.")
                message = getattr(error, "message", str(error))
                messagebox.showerror("Supabase", message, parent=self.root)
            finally:
                self.update_buttons()

        self.root.after(80, finish)

    def login(self):
        dialog = LoginDialog(self.root, title="Catalog administrator login")
        if not dialog.result:
            return
        email, password = dialog.result

        def connect():
            database = Database()
            snapshot = database.login(email, password)
            return database, snapshot

        def connected(result):
            self.database, snapshot = result
            self.load(snapshot)

        self.run_task("Signing in…", connect, connected)

    def load(self, snapshot):
        self.catalog.load(snapshot)
        self.render()

    def refresh(self):
        if self.catalog.dirty() and not messagebox.askyesno(
            "Update", "Discard local changes and download the latest catalog?", parent=self.root,
        ):
            return
        self.run_task("Downloading catalog and requests…", self.database.snapshot, self.load)

    def discard(self):
        if self.catalog.dirty() and messagebox.askyesno("Discard changes", "Discard all unsaved edits?", parent=self.root):
            self.catalog.load({
                "media": list(self.catalog.original.values()),
                "requests": list(self.catalog.original_requests.values()),
            })
            self.render()

    def save(self):
        media, requests = self.catalog.changes()
        if not media and not requests:
            return
        removed = sum(change["operation"] == "delete" for change in media)
        message = f"Save {len(media)} catalog changes and {len(requests)} request updates?"
        if removed:
            message += f" This includes {removed} permanent catalog deletions."
        if messagebox.askyesno("Save to Supabase", message, parent=self.root):
            self.run_task("Saving changes…", lambda: self.database.save(media, requests), self.load)

    def media_change(self, row):
        if row["id"] < 0:
            return "New"
        return "Edited" if row != self.catalog.original[row["id"]] else ""

    def sort_media(self, key):
        previous, reverse = self.media_order
        self.media_order = (key, not reverse if previous == key else False)
        current, descending = self.media_order
        for column, name, label in (
            ("#0", "title", "Cover / Title"), ("year", "year", "Year"),
            ("category", "category", "Category"), ("aliases", "aliases", "Alternative titles"),
            ("source", "source", "Source URL"), ("change", "change", "Local change"),
        ):
            self.media_tree.heading(column, text=label + ((" ▼" if descending else " ▲") if name == current else ""))
        self.render_media()

    def render_media(self):
        selected = self.media_tree.selection()
        old_rows = self.media_tree.get_children()
        if old_rows:
            self.media_tree.delete(*old_rows)
        query = self.query.get().strip().lower()
        category = self.category.get().lower().replace(" ", "_")
        rows = [
            row for row in self.catalog.media.values()
            if (category == "all" or category == row["category"])
            and any(query in name.lower() for name in [row["title"], *row["alternative_titles"]])
        ]
        key, reverse = self.media_order
        key_functions = {
            "title": lambda row: row["title"].lower(),
            "year": lambda row: row["year"] or 0,
            "category": lambda row: row["category"],
            "aliases": lambda row: " ".join(row["alternative_titles"]).lower(),
            "source": lambda row: row.get("source_url") or "",
            "change": self.media_change,
        }
        rows.sort(key=lambda row: row["title"].lower())
        rows.sort(key=key_functions[key], reverse=reverse)
        for index, row in enumerate(rows):
            change = self.media_change(row)
            self.media_tree.insert("", "end", iid=str(row["id"]), text=row["title"], image=self.covers.image(row.get("img")),
                                   values=(row["year"] or "", row["category"], " | ".join(row["alternative_titles"]),
                                           row.get("source_url") or "", change),
                                   tags=(row_tag(index, bool(change)),))
        if selected and self.media_tree.exists(selected[0]):
            self.media_tree.selection_set(selected[0])
            self.media_tree.see(selected[0])
        self.tabs.tab(self.catalog_tab, text=f"Catalog ({len(rows)}/{len(self.catalog.media)})")
        self.schedule_covers()

    def schedule_covers(self):
        if self.cover_load_job is not None:
            self.root.after_cancel(self.cover_load_job)
        self.cover_load_job = self.root.after(100, self.load_covers)

    def load_covers(self):
        self.cover_load_job = None
        if self.tabs.select() == str(self.catalog_tab):
            self.covers.load_visible()

    def render_requests(self):
        selected = self.request_tree.selection()
        old_rows = self.request_tree.get_children()
        if old_rows:
            self.request_tree.delete(*old_rows)
        status = self.request_status.get()
        pending = sum(row["status"] == "pending" for row in self.catalog.requests.values())
        index = 0
        for row in self.catalog.requests.values():
            if status != "all" and row["status"] != status:
                continue
            changed = row != self.catalog.original_requests[row["id"]]
            self.request_tree.insert("", "end", iid=str(row["id"]),
                                     values=(row["username"], row.get("title") or row["source_url"],
                                             row["category"], row.get("year") or "", row["status"] + (" *" if changed else ""),
                                             row["created_at"][:10]), tags=(row_tag(index, changed),))
            index += 1
        if selected and self.request_tree.exists(selected[0]):
            self.request_tree.selection_set(selected[0])
            self.request_tree.see(selected[0])
        self.tabs.tab(self.request_tab, text=f"Requests ({pending} pending)")
        self.show_request()

    def render(self):
        self.render_media()
        self.render_requests()
        media, requests = self.catalog.changes()
        self.count_status.set(f"{len(self.catalog.media)} titles    ·    {len(media)} unsaved catalog changes    ·    {len(requests)} unsaved request changes")
        self.update_buttons()

    def selected_media(self):
        selection = self.media_tree.selection()
        return self.catalog.media.get(int(selection[0])) if selection else None

    def selected_request(self):
        selection = self.request_tree.selection()
        return self.catalog.requests.get(int(selection[0])) if selection else None

    def show_request(self):
        row = self.selected_request()
        text = "Select a request to view its details."
        if row:
            linked = self.catalog.media.get(row.get("resolved_media_id"))
            text = "\n".join((
                f'From: {row["username"]}    |    Status: {row["status"]}',
                f'Title: {row.get("title") or "—"}    |    Year: {row.get("year") or "—"}    |    Category: {row["category"]}',
                "Alternative titles: " + " | ".join(row.get("alternative_titles", [])),
                f'Source: {row["source_url"]}', f'Cover: {row.get("img") or "—"}',
                f'Message: {row.get("message") or "—"}',
                f'Linked title: {linked["title"] if linked else "—"}',
            ))
        self.request_details.configure(state="normal")
        self.request_details.delete("1.0", "end")
        self.request_details.insert("1.0", text)
        self.request_details.configure(state="disabled")

    def add(self):
        if self.database and not self.busy:
            dialog = MediaDialog(self.root, "Add catalog entry", self.catalog)
            if dialog.result is not None:
                self.render()

    def edit(self):
        row = self.selected_media()
        if row and not self.busy:
            dialog = MediaDialog(self.root, "Edit catalog entry", self.catalog, row, row["id"])
            if dialog.result is not None:
                self.render()

    def remove(self):
        row = self.selected_media()
        if not row or self.busy:
            return
        if messagebox.askyesno("Remove locally", f'Remove "{row["title"]}" when saving? Titles in user lists cannot be deleted.', parent=self.root):
            try:
                self.catalog.remove(row["id"])
                self.render()
            except ValueError as error:
                messagebox.showwarning("Remove title", str(error), parent=self.root)

    def import_json(self):
        path = filedialog.askopenfilename(parent=self.root, filetypes=[("JSON files", "*.json"), ("All files", "*.*")])
        if not path:
            return
        try:
            values = json.loads(Path(path).read_text(encoding="utf-8-sig"))
            count, skipped = self.catalog.import_entries(values)
            self.render()
            report = f"{count} titles staged locally. {len(skipped)} possible duplicates skipped.\n"
            if skipped:
                report += "\n" + "\n".join(f"{title} → {matches}" for title, matches in skipped)
            ReportDialog(self.root, "JSON import", report)
        except (OSError, ValueError) as error:
            messagebox.showerror("JSON import", str(error), parent=self.root)

    def copy_titles(self):
        titles = sorted((row["title"] for row in self.catalog.media.values()), key=str.lower)
        self.root.clipboard_clear()
        self.root.clipboard_append(" | ".join(titles))
        self.connection_status.set(f"Copied {len(titles)} titles to the clipboard.")

    def open_source(self):
        row = self.selected_media()
        if row and row.get("source_url"):
            webbrowser.open(row["source_url"])

    def open_request_link(self, field):
        row = self.selected_request()
        if row and row.get(field):
            webbrowser.open(row[field])

    def create_from_request(self):
        row = self.selected_request()
        if not row:
            return
        entry = {key: row.get(key) for key in MEDIA_FIELDS}
        dialog = MediaDialog(self.root, "Create entry from request", self.catalog, entry)
        if dialog.result is not None:
            self.catalog.review(row["id"], "approved", dialog.result)
            self.render()

    def approve_existing(self):
        row = self.selected_request()
        if not row:
            return
        dialog = ChooseEntryDialog(self.root, self.catalog.media.values(), row.get("title") or "")
        if dialog.result is None:
            return
        entry_id = dialog.result
        existing = self.catalog.media[entry_id]
        proposed = {**existing}
        for key in ("year", "img", "source_url"):
            if proposed.get(key) is None and row.get(key):
                proposed[key] = row[key]
        proposed["alternative_titles"] = [*existing["alternative_titles"], *row.get("alternative_titles", [])]
        if row.get("title"):
            proposed["alternative_titles"].append(row["title"])
        editor = MediaDialog(self.root, "Review existing catalog entry", self.catalog, proposed, entry_id)
        if editor.result is not None:
            self.catalog.review(row["id"], "approved", entry_id)
            self.render()

    def review_request(self, status):
        row = self.selected_request()
        if row:
            self.catalog.review(row["id"], status)
            self.render()

    def close(self):
        if self.busy:
            messagebox.showinfo("Please wait", "Wait for the current operation to finish.", parent=self.root)
            return
        if self.catalog.dirty() and not messagebox.askyesno(
            "Unsaved changes", "Close without saving your local changes?", parent=self.root,
        ):
            return
        self.covers.close()
        self.executor.shutdown(wait=False, cancel_futures=True)
        self.root.destroy()


if __name__ == "__main__":
    root = tk.Tk()
    CatalogAdmin(root)
    root.mainloop()
