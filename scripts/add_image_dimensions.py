#!/usr/bin/env python3
"""Fill in missing width/height on post images so lazy-loaded images keep their space.

Posts reference images in two ways: raw `<img>` tags and Markdown `![alt](src)`.
Neither carries dimensions, and `assets/js/_main.js` turns every image after the
first one into `loading="lazy"`, so an image without dimensions pushes the text
below it around while it loads.

This script reads the real pixel size of each local image and writes the matching
attributes:

* `<img>` tags get the missing `width`/`height` appended before the closing bracket.
* Markdown images get a kramdown inline attribute list (`{: width="…"
  height="…"}`), which kramdown applies to the generated `<img>` in every
  position: standalone, inline with text, inside a link, or with a title.
* An image that already declares one dimension keeps it and gains the other,
  scaled by the real aspect ratio, so hand-tuned display widths stay intact.

Images that already declare both dimensions, remote images, and images inside
fenced code blocks are left alone, so the script is safe to re-run.

Usage:
    python3 scripts/add_image_dimensions.py            # rewrite the sources
    python3 scripts/add_image_dimensions.py --check    # report only, write nothing

Needs Pillow: python3 -m pip install pillow
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from urllib.parse import unquote

try:
    from PIL import Image
except ImportError:  # pragma: no cover - environment problem, not input problem
    sys.exit("Pillow is required: python3 -m pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SCAN_GLOBS = (
    "_posts/**/*.md",
    "_legacy/**/*.md",
    "_chapters/**/*.md",
    "_pages/**/*.md",
)

IMG_TAG = re.compile(r"<img\b(?:[^>\"']|\"[^\"]*\"|'[^']*')*?/?>", re.IGNORECASE)
ATTR = re.compile(r"([A-Za-z_:][-\w:.]*)\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s\"'>]+))")
MD_IMAGE = re.compile(
    r"!\[(?P<alt>[^\]]*)\]\((?P<src>[^)\s]+)(?P<title>\s+(?:\"[^\"]*\"|'[^']*'))?\)"
    r"(?P<ial>\s*\{:[^}]*\})?"
)
FENCE = re.compile(r"^\s*(?:```|~~~)", re.MULTILINE)
SVG_ROOT = re.compile(r"<svg\b(?:[^>\"']|\"[^\"]*\"|'[^']*')*?>", re.IGNORECASE)
EXTERNAL = re.compile(r"^(?:[a-z][a-z0-9+.-]*:|//)", re.IGNORECASE)
PLAIN_NUMBER = re.compile(r"^\s*([0-9]*\.?[0-9]+)\s*(?:px)?\s*$", re.IGNORECASE)
IAL_WIDTH = re.compile(r'\bwidth\s*=\s*"([^"]*)"')
IAL_HEIGHT = re.compile(r'\bheight\s*=\s*"([^"]*)"')
EXIF_ORIENTATION = 0x0112
# EXIF orientations that swap the displayed width and height.
TRANSPOSED_ORIENTATIONS = {5, 6, 7, 8}


class Report:
    """Counts what the run did, and remembers what it could not resolve."""

    def __init__(self) -> None:
        self.html_updated = 0
        self.markdown_updated = 0
        self.already_sized = 0
        self.external = 0
        self.no_src = 0
        self.unresolved: list[str] = []
        self.files_changed: list[Path] = []

    def add_unresolved(self, source: Path, src: str, reason: str) -> None:
        self.unresolved.append(f"{source.relative_to(ROOT)}: {src} ({reason})")


def plain_number(value: str | None) -> float | None:
    """Return a CSS length that is a plain pixel count, else None."""
    if not value:
        return None
    match = PLAIN_NUMBER.match(value)
    return float(match.group(1)) if match else None


def svg_size(path: Path) -> tuple[int, int] | None:
    """Read an SVG's intrinsic size from its root element."""
    try:
        head = path.read_text(encoding="utf-8", errors="replace")[:20000]
    except OSError:
        return None

    root = SVG_ROOT.search(head)
    if not root:
        return None

    attributes = {
        name.lower(): (double or single or bare)
        for name, double, single, bare in ATTR.findall(root.group(0))
    }

    width = plain_number(attributes.get("width"))
    height = plain_number(attributes.get("height"))
    if width and height:
        return max(1, round(width)), max(1, round(height))

    view_box = attributes.get("viewbox")
    if view_box:
        parts = re.split(r"[\s,]+", view_box.strip())
        if len(parts) == 4:
            try:
                return max(1, round(float(parts[2]))), max(1, round(float(parts[3])))
            except ValueError:
                return None
    return None


def image_size(path: Path) -> tuple[int, int] | None:
    """Return the displayed pixel size of an image, or None when unreadable."""
    if path.suffix.lower() == ".svg":
        return svg_size(path)

    try:
        with Image.open(path) as image:
            width, height = image.size
            try:
                orientation = image.getexif().get(EXIF_ORIENTATION) or 0
            except Exception:
                orientation = 0
    except Exception:
        return None

    if orientation in TRANSPOSED_ORIENTATIONS:
        width, height = height, width
    return width, height


def resolve(src: str, source: Path) -> Path | None:
    """Map an image reference to a file in the repository, or None if remote."""
    if EXTERNAL.match(src):
        return None
    clean = unquote(src.split("?", 1)[0].split("#", 1)[0])
    if clean.startswith("/"):
        return ROOT / clean.lstrip("/")
    return (source.parent / clean).resolve()


def fence_ranges(text: str) -> list[tuple[int, int]]:
    """Character ranges covered by fenced code blocks, which must stay verbatim."""
    ranges: list[tuple[int, int]] = []
    start: int | None = None
    for match in FENCE.finditer(text):
        if start is None:
            start = match.start()
        else:
            ranges.append((start, match.end()))
            start = None
    if start is not None:
        ranges.append((start, len(text)))
    return ranges


def missing_attributes(
    real: tuple[int, int], declared_width: str | None, declared_height: str | None
) -> str | None:
    """Build the attribute text to add, or None when the markup cannot be fixed.

    A dimension the markup already declares is kept and the other one is scaled
    from the real aspect ratio, so hand-tuned display widths survive.
    """
    width, height = real
    given_width = plain_number(declared_width)
    given_height = plain_number(declared_height)

    # A declared length that is not a pixel count (a percentage, say) cannot be
    # turned into the matching dimension, so leave the image alone.
    if (declared_width and given_width is None) or (declared_height and given_height is None):
        return None

    parts: list[str] = []
    if given_width is None:
        if given_height is not None:
            width = max(1, round(given_height * width / height))
        parts.append(f'width="{round(width)}"')
    if given_height is None:
        if given_width is not None:
            height = max(1, round(given_width * height / width))
        parts.append(f'height="{round(height)}"')

    return " ".join(parts) if parts else None


def patch_img_tag(match: re.Match[str], source: Path, report: Report) -> str:
    tag = match.group(0)
    attributes = {
        name.lower(): (double or single or bare)
        for name, double, single, bare in ATTR.findall(tag)
    }

    if "width" in attributes and "height" in attributes:
        report.already_sized += 1
        return tag

    src = attributes.get("src")
    if not src:
        report.no_src += 1
        return tag

    path = resolve(src, source)
    if path is None:
        report.external += 1
        return tag

    real = image_size(path) if path.is_file() else None
    if real is None:
        report.add_unresolved(source, src, "missing file" if not path.is_file() else "unreadable")
        return tag

    addition = missing_attributes(real, attributes.get("width"), attributes.get("height"))
    if addition is None:
        report.add_unresolved(source, src, "declared size is not a pixel count")
        return tag

    report.html_updated += 1
    body = tag[: tag.rfind(">")]
    if body.endswith("/"):
        return f"{body[:-1]} {addition}/>"
    return f"{body} {addition}>"


def patch_markdown_image(match: re.Match[str], source: Path, report: Report) -> str:
    original = match.group(0)
    ial = match.group("ial")
    declared_width = declared_height = None

    if ial:
        width_match = IAL_WIDTH.search(ial)
        height_match = IAL_HEIGHT.search(ial)
        if width_match and height_match:
            report.already_sized += 1
            return original
        declared_width = width_match.group(1) if width_match else None
        declared_height = height_match.group(1) if height_match else None

    src = match.group("src")
    path = resolve(src, source)
    if path is None:
        report.external += 1
        return original

    real = image_size(path) if path.is_file() else None
    if real is None:
        report.add_unresolved(source, src, "missing file" if not path.is_file() else "unreadable")
        return original

    addition = missing_attributes(real, declared_width, declared_height)
    if addition is None:
        report.add_unresolved(source, src, "declared size is not a pixel count")
        return original

    report.markdown_updated += 1
    if not ial:
        return f"{original}{{: {addition}}}"

    # Extend the existing attribute list instead of adding a second one.
    prefix = original[: len(original) - len(ial)]
    body = ial[: ial.rfind("}")].rstrip()
    return f"{prefix}{body} {addition}}}"


def rewrite(path: Path, report: Report) -> str | None:
    """Return the updated file contents, or None when nothing needs to change."""
    text = path.read_text(encoding="utf-8")
    ranges = fence_ranges(text)

    candidates: list[tuple[int, str, re.Match[str]]] = []
    for kind, pattern in (("html", IMG_TAG), ("markdown", MD_IMAGE)):
        for match in pattern.finditer(text):
            if any(start <= match.start() < end for start, end in ranges):
                continue
            candidates.append((match.start(), kind, match))
    candidates.sort(key=lambda item: item[0])

    pieces: list[str] = []
    cursor = 0
    for _, kind, match in candidates:
        patched = (
            patch_img_tag(match, path, report)
            if kind == "html"
            else patch_markdown_image(match, path, report)
        )
        pieces.append(text[cursor : match.start()])
        pieces.append(patched)
        cursor = match.end()
    pieces.append(text[cursor:])

    updated = "".join(pieces)
    if updated == text:
        return None

    report.files_changed.append(path.relative_to(ROOT))
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--check",
        action="store_true",
        help="report what would change without writing anything",
    )
    args = parser.parse_args()

    report = Report()
    pending: list[tuple[Path, str]] = []
    for pattern in SCAN_GLOBS:
        for path in sorted(ROOT.glob(pattern)):
            if not path.is_file():
                continue
            updated = rewrite(path, report)
            if updated is not None:
                pending.append((path, updated))

    # Parse every file first, then write, so a failure part-way through cannot
    # leave the sources half-updated.
    if not args.check:
        for path, updated in pending:
            path.write_text(updated, encoding="utf-8")

    print(f"<img> tags updated:        {report.html_updated}")
    print(f"Markdown images updated:   {report.markdown_updated}")
    print(f"already sized (skipped):   {report.already_sized}")
    print(f"remote images (skipped):   {report.external}")
    if report.no_src:
        print(f"<img> without src:         {report.no_src}")
    print(f"files changed:             {len(report.files_changed)}")

    if report.unresolved:
        print(f"\nCould not resolve {len(report.unresolved)} image(s):")
        for line in report.unresolved:
            print(f"  {line}")

    if args.check and report.files_changed:
        print("\nSources are missing image dimensions; run without --check to fix.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
