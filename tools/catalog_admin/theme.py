from tkinter import ttk


BACKGROUND = "#15151d"
SURFACE = "#232332"
FIELD = "#12121a"
ROW = "#1e1e2a"
TEXT = "#ecebf7"
MUTED = "#a3a2bd"
ACCENT = "#8a8af8"
ACCENT_HOVER = "#a4a4ff"
BORDER = "#343449"
DANGER = "#ff9298"
PENDING_BACKGROUND = "#403521"
PENDING_TEXT = "#ffdb8a"
SELECTED = "#43436b"

TEXT_OPTIONS = {
    "background": FIELD,
    "foreground": TEXT,
    "insertbackground": TEXT,
    "selectbackground": SELECTED,
    "selectforeground": TEXT,
    "highlightbackground": BORDER,
    "highlightcolor": ACCENT,
    "highlightthickness": 1,
    "borderwidth": 0,
    "relief": "flat",
}


def apply_theme(root):
    root.configure(background=BACKGROUND)
    root.option_add("*Background", BACKGROUND)
    root.option_add("*Foreground", TEXT)
    root.option_add("*Font", ("Segoe UI", 10))
    root.option_add("*TCombobox*Listbox.background", FIELD)
    root.option_add("*TCombobox*Listbox.foreground", TEXT)
    root.option_add("*TCombobox*Listbox.selectBackground", SELECTED)
    root.option_add("*TCombobox*Listbox.selectForeground", TEXT)

    style = ttk.Style(root)
    style.theme_use("clam")
    style.configure(".", background=BACKGROUND, foreground=TEXT, font=("Segoe UI", 10),
                    bordercolor=BORDER, lightcolor=BORDER, darkcolor=BORDER, focuscolor=ACCENT)
    style.configure("TFrame", background=BACKGROUND)
    style.configure("TLabel", background=BACKGROUND, foreground=TEXT)
    style.configure("Brand.TLabel", foreground=ACCENT, font=("Segoe UI", 15, "bold"))
    style.configure("Muted.TLabel", foreground=MUTED)
    style.configure("TLabelframe", background=BACKGROUND, bordercolor=BORDER, relief="solid")
    style.configure("TLabelframe.Label", background=BACKGROUND, foreground=MUTED, font=("Segoe UI", 10, "bold"))
    style.configure("TButton", background=SURFACE, foreground=TEXT, padding=(9, 6), borderwidth=1,
                    relief="flat", anchor="center")
    style.map("TButton", background=[("disabled", BACKGROUND), ("pressed", SELECTED), ("active", ROW)],
              foreground=[("disabled", "#777787")], bordercolor=[("focus", ACCENT), ("active", ACCENT)])
    style.configure("Accent.TButton", background=ACCENT, foreground=FIELD, font=("Segoe UI", 10, "bold"))
    style.map("Accent.TButton", background=[("disabled", SURFACE), ("pressed", "#7777d8"), ("active", ACCENT_HOVER)],
              foreground=[("disabled", "#777787"), ("!disabled", FIELD)])
    style.configure("Danger.TButton", foreground=DANGER)
    style.map("Danger.TButton", foreground=[("disabled", "#777787"), ("!disabled", DANGER)])
    style.configure("TEntry", fieldbackground=FIELD, foreground=TEXT, insertcolor=TEXT, padding=6)
    style.map("TEntry", bordercolor=[("focus", ACCENT)])
    style.configure("TCombobox", fieldbackground=FIELD, foreground=TEXT, arrowcolor=MUTED, padding=5)
    style.map("TCombobox", fieldbackground=[("readonly", FIELD)], foreground=[("readonly", TEXT)],
              selectbackground=[("readonly", FIELD)], selectforeground=[("readonly", TEXT)],
              bordercolor=[("focus", ACCENT)])
    style.configure("TNotebook", background=BACKGROUND, bordercolor=BORDER, borderwidth=1, tabmargins=(0, 0, 0, 0))
    style.configure("TNotebook.Tab", background=SURFACE, foreground=MUTED, padding=(14, 9))
    style.map("TNotebook.Tab", background=[("selected", ROW), ("active", SELECTED)],
              foreground=[("selected", ACCENT_HOVER), ("active", TEXT)])
    style.configure("Treeview", background=ROW, fieldbackground=ROW, foreground=TEXT,
                    bordercolor=BORDER, borderwidth=1, relief="solid")
    style.map("Treeview", background=[("selected", SELECTED)], foreground=[("selected", TEXT)])
    style.configure("Treeview.Heading", background=SURFACE, foreground=TEXT,
                    font=("Segoe UI", 10, "bold"), padding=(8, 10), relief="raised")
    style.map("Treeview.Heading", background=[("active", SELECTED)])
    style.configure("Catalog.Treeview", rowheight=62)
    style.configure("Request.Treeview", rowheight=36)
    style.configure("Vertical.TScrollbar", background=SURFACE, troughcolor=BACKGROUND, arrowcolor=MUTED)
    style.configure("Horizontal.TScrollbar", background=SURFACE, troughcolor=BACKGROUND, arrowcolor=MUTED)
    for name in ("Vertical.TScrollbar", "Horizontal.TScrollbar"):
        style.map(name, background=[("active", SELECTED)])


def style_rows(tree):
    tree.tag_configure("even", background=ROW, foreground=TEXT)
    tree.tag_configure("odd", background=BACKGROUND, foreground=TEXT)
    tree.tag_configure("changed", background=PENDING_BACKGROUND, foreground=PENDING_TEXT)


def row_tag(index, changed=False):
    if changed:
        return "changed"
    return "even" if index % 2 == 0 else "odd"
