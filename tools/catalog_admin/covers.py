from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from queue import Empty, Queue
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from PIL import Image, ImageOps, ImageTk
from theme import BORDER


def download_cover(url):
    if urlsplit(url).scheme != "https":
        raise ValueError("HTTPS cover required.")
    request = Request(url, headers={"User-Agent": "AniTierCatalogAdmin/1.0"})
    with urlopen(request, timeout=8) as response:
        if urlsplit(response.url).scheme != "https":
            raise ValueError("HTTPS cover required.")
        data = response.read(3_000_001)
    if len(data) > 3_000_000:
        raise ValueError("Cover exceeds preview size limit.")
    with Image.open(BytesIO(data)) as image:
        if image.width * image.height > 16_000_000:
            raise ValueError("Cover dimensions exceed preview size limit.")
        return ImageOps.contain(image.convert("RGBA"), (36, 50))


class Covers:
    def __init__(self, root, tree, catalog):
        self.root = root
        self.tree = tree
        self.catalog = catalog
        self.cache = {}
        self.pending = set()
        self.executor = ThreadPoolExecutor(max_workers=4)
        self.results = Queue()
        self.placeholder = ImageTk.PhotoImage(Image.new("RGB", (36, 50), BORDER), master=root)
        self.root.after(120, self.poll)

    def image(self, url):
        return self.cache.get(url) or self.placeholder

    def load_visible(self):
        for item in self.tree.get_children():
            if not self.tree.bbox(item):
                continue
            url = self.catalog.media[int(item)].get("img")
            if not url or url in self.cache or url in self.pending:
                continue
            self.pending.add(url)
            future = self.executor.submit(download_cover, url)
            future.add_done_callback(lambda result, url=url: self.results.put((url, result)))

    def poll(self):
        while True:
            try:
                url, result = self.results.get_nowait()
            except Empty:
                break
            self.pending.discard(url)
            try:
                self.cache[url] = ImageTk.PhotoImage(result.result(), master=self.root)
            except Exception:
                self.cache[url] = None
            for item in self.tree.get_children():
                if self.catalog.media[int(item)].get("img") == url:
                    self.tree.item(item, image=self.image(url))
        self.root.after(120, self.poll)

    def close(self):
        self.executor.shutdown(wait=False, cancel_futures=True)
