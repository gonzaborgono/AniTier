import tkinter as tk
from tkinter import messagebox, simpledialog, ttk

from catalog import CATEGORIES
from theme import BACKGROUND, TEXT_OPTIONS


class AdminDialog(simpledialog.Dialog):
    confirm_label = "OK"
    submit_on_return = True

    def buttonbox(self):
        self.configure(background=BACKGROUND)
        box = ttk.Frame(self, padding=(12, 4, 12, 12))
        ttk.Button(box, text=self.confirm_label, command=self.ok, style="Accent.TButton").pack(side="left", padx=(0, 6))
        ttk.Button(box, text="Cancel", command=self.cancel).pack(side="left")
        if self.submit_on_return:
            self.bind("<Return>", self.ok)
        self.bind("<Escape>", self.cancel)
        box.pack()


class LoginDialog(AdminDialog):
    confirm_label = "Log in"

    def body(self, parent):
        ttk.Label(parent, text="AniTier account email").grid(row=0, column=0, sticky="w", pady=(0, 4))
        self.email = ttk.Entry(parent, width=42)
        self.email.grid(row=1, column=0, sticky="ew")
        ttk.Label(parent, text="Password").grid(row=2, column=0, sticky="w", pady=(10, 4))
        self.password = ttk.Entry(parent, show="*", width=42)
        self.password.grid(row=3, column=0, sticky="ew")
        return self.email

    def validate(self):
        if self.email.get().strip() and self.password.get():
            return True
        messagebox.showwarning("Sign in", "Enter your email and password.", parent=self)
        return False

    def apply(self):
        self.result = (self.email.get().strip(), self.password.get())


class MediaDialog(AdminDialog):
    confirm_label = "Save locally"
    submit_on_return = False

    def __init__(self, parent, title, catalog, entry=None, entry_id=None):
        self.catalog = catalog
        self.entry = entry or {}
        self.entry_id = entry_id
        super().__init__(parent, title=title)

    def body(self, parent):
        fields = (
            ("Title", "title"), ("Category", "category"), ("Year", "year"),
            ("Cover image URL", "img"), ("Source URL", "source_url"),
        )
        self.variables = {}
        first = None
        for index, (label, key) in enumerate(fields):
            ttk.Label(parent, text=label).grid(row=index, column=0, sticky="w", padx=(0, 12), pady=5)
            value = self.entry.get(key)
            variable = tk.StringVar(value=str(value) if value is not None else ("anime" if key == "category" else ""))
            self.variables[key] = variable
            if key == "category":
                field = ttk.Combobox(parent, textvariable=variable, values=CATEGORIES, state="readonly")
            else:
                field = ttk.Entry(parent, textvariable=variable, width=65)
            field.grid(row=index, column=1, sticky="ew", pady=5)
            if first is None:
                first = field
        ttk.Label(parent, text="Alternative titles\n(one per line)").grid(row=5, column=0, sticky="nw", padx=(0, 12), pady=5)
        self.aliases = tk.Text(parent, height=5, width=55, wrap="word", padx=8, pady=6, **TEXT_OPTIONS)
        self.aliases.grid(row=5, column=1, sticky="ew", pady=5)
        self.aliases.insert("1.0", "\n".join(self.entry.get("alternative_titles", [])))
        parent.columnconfigure(1, weight=1)
        return first

    def validate(self):
        values = {key: variable.get().strip() for key, variable in self.variables.items()}
        try:
            values["year"] = int(values["year"]) if values["year"] else None
            values["alternative_titles"] = self.aliases.get("1.0", "end-1c").splitlines()
            self.result = self.catalog.put(values, self.entry_id)
        except ValueError as error:
            messagebox.showwarning("Review entry", str(error), parent=self)
            return False
        return True


class ChooseEntryDialog(AdminDialog):
    confirm_label = "Choose title"

    def __init__(self, parent, entries, initial_query=""):
        self.entries = sorted(entries, key=lambda row: row["title"].lower())
        self.initial_query = initial_query
        super().__init__(parent, title="Choose catalog title")

    def body(self, parent):
        self.query = tk.StringVar(value=self.initial_query)
        search = ttk.Entry(parent, textvariable=self.query, width=64)
        search.pack(fill="x", pady=(0, 8))
        self.listbox = tk.Listbox(parent, width=76, height=13, exportselection=False, activestyle="none",
                                  **{key: value for key, value in TEXT_OPTIONS.items() if key != "insertbackground"})
        self.listbox.pack(fill="both", expand=True)
        self.listbox.bind("<Double-1>", lambda event: self.ok())
        self.query.trace_add("write", self.filter)
        self.filter()
        return search

    def filter(self, *_):
        query = self.query.get().strip().lower()
        self.visible = [
            row for row in self.entries
            if any(query in name.lower() for name in [row["title"], *row["alternative_titles"]])
        ]
        self.listbox.delete(0, "end")
        for row in self.visible:
            self.listbox.insert("end", f'{row["title"]}  ·  {row["category"]}  ·  {row["year"] or "—"}')

    def validate(self):
        selection = self.listbox.curselection()
        if not selection:
            messagebox.showwarning("Choose title", "Select a catalog entry.", parent=self)
            return False
        self.result = self.visible[selection[0]]["id"]
        return True


class ReportDialog(AdminDialog):
    def __init__(self, parent, title, text):
        self.report = text
        super().__init__(parent, title=title)

    def body(self, parent):
        report = tk.Text(parent, width=79, height=16, wrap="word", padx=8, pady=6, **TEXT_OPTIONS)
        scroll = ttk.Scrollbar(parent, orient="vertical", command=report.yview)
        report.configure(yscrollcommand=scroll.set)
        report.pack(side="left", fill="both", expand=True)
        scroll.pack(side="right", fill="y")
        report.insert("1.0", self.report)
        report.configure(state="disabled")
        return report

    def buttonbox(self):
        self.configure(background=BACKGROUND)
        ttk.Button(self, text="Close", command=self.cancel, style="Accent.TButton").pack(pady=12)
        self.bind("<Escape>", self.cancel)
