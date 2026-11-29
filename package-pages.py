"""Build or verify the terminal's Cloudflare Pages upload archive."""

import argparse
from html.parser import HTMLParser
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parent
SITE = ROOT / "terminal"


class PageAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.names = {"index.html", "_worker.js"}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            url = attrs.get("src")
        elif tag == "link" and attrs.get("rel") == "stylesheet":
            url = attrs.get("href")
        else:
            return
        if not url:
            return
        parsed = urlsplit(url)
        if parsed.scheme or parsed.netloc:
            return
        name = parsed.path.lstrip("/")
        if not name or not (SITE / name).resolve().is_relative_to(SITE):
            raise ValueError(f"Unexpected terminal asset: {name}")
        self.names.add(name)


def verify(archive, names):
    with ZipFile(archive) as bundle:
        if sorted(bundle.namelist()) != sorted(names):
            raise ValueError("Archive entries differ from the terminal runtime files")
        for name in names:
            if bundle.read(name) != (SITE / name).read_bytes():
                raise ValueError(f"Archive differs from source: {name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "rodi-terminal-pages.zip")
    parser.add_argument("--verify", action="store_true", help="Check an existing archive")
    args = parser.parse_args()
    assets = PageAssets()
    assets.feed((SITE / "index.html").read_text(encoding="utf-8"))
    if args.verify:
        verify(args.output, assets.names)
    else:
        with NamedTemporaryFile(dir=args.output.parent, delete=False) as tmp:
            pending = Path(tmp.name)
        try:
            with ZipFile(pending, "w", compression=ZIP_DEFLATED) as bundle:
                for name in sorted(assets.names):
                    bundle.write(SITE / name, name)
            verify(pending, assets.names)
            pending.replace(args.output)
        finally:
            pending.unlink(missing_ok=True)
    print(f"{args.output.name}: verified {len(assets.names)} runtime files")


if __name__ == "__main__":
    main()
