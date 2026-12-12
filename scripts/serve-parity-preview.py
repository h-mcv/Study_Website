#!/usr/bin/env python3
"""Loopback-only viewer for an extracted original-style parity artifact.

Guest builds contain no account service. A separately marked staging build
connects only to the isolated staging project, never production.
Usage from the extracted artifact: python3 serve-parity-preview.py lc
"""
import argparse
import functools
import http.server
import json
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, unquote


class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, root, aliases, **kwargs):
        self.root = root
        self.aliases = aliases
        super().__init__(*args, directory=str(root), **kwargs)

    def end_headers(self):
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def file_for(self, route):
        # Resolve only the static files within this extracted brand.
        if not route.startswith("/") or route.startswith("//") or "\\" in route:
            return None
        parts = route.strip("/").split("/")
        if any(part in (".", "..") or "\x00" in part for part in parts):
            return None
        relative = route.lstrip("/")
        candidates = [relative] if relative and not route.endswith("/") else []
        if relative and not route.endswith("/"):
            candidates += [relative + ".html"]
        candidates += [relative.rstrip("/") + "/index.html" if relative else "index.html"]
        for name in candidates:
            path = (self.root / name).resolve()
            if path.is_relative_to(self.root) and path.is_file():
                return path
        return None

    def send_head(self):
        try:
            url = urlsplit(self.path)
            if url.scheme or url.netloc:
                raise ValueError("absolute URL")
            route = unquote(url.path, errors="strict")
        except (ValueError, UnicodeError):
            self.send_error(400, "Invalid preview URL")
            return None
        target = self.aliases.get(route)
        if target:
            destination = urlsplit(target)
            if self.file_for(destination.path) is None:
                self.send_error(404, "Page not included in this brand")
                return None
            query = dict(parse_qsl(url.query, keep_blank_values=True))
            query.update(parse_qsl(destination.query, keep_blank_values=True))
            self.send_response(307)
            self.send_header("Location", destination.path + ("?" + urlencode(query) if query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None
        path = self.file_for(route)
        if path is None:
            self.send_error(404, "Page not included in this brand")
            return None
        # The standard handler supplies MIME types and conditional GET/HEAD.
        # Percent-encode the path so reserved filename characters stay literal.
        from urllib.parse import quote
        self.path = "/" + quote(path.relative_to(self.root).as_posix(), safe="/")
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404, "Directory listings are disabled")
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("brand", choices=("lc", "jc", "hub"))
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--artifact", type=Path, default=Path(__file__).resolve().parent)
    args = parser.parse_args()
    root = (args.artifact / args.brand).resolve()
    if not (root / "index.html").is_file() or not (root / "preview-routes.json").is_file():
        parser.error("Choose an extracted study-react-parity-previews artifact.")
    marker = root / "preview-account-mode.json"
    staging = marker.is_file()
    if staging:
        try:
            mode = json.loads(marker.read_text(encoding="utf-8"))
            if mode != {"mode": "staging", "project": "qsvttqhjbrxoqynwvqwt", "variant": args.brand} or args.brand == "hub":
                raise ValueError("unexpected staging identity")
        except (ValueError, OSError):
            parser.error("Unrecognised account-enabled artifact; refusing to serve.")
    entries = json.loads((root / "preview-routes.json").read_text(encoding="utf-8"))
    aliases = {}
    for source, target in entries:
        parsed = urlsplit(target)
        if not isinstance(source, str) or not source.startswith("/") or source.startswith("//") or source in aliases or parsed.scheme or parsed.netloc or not parsed.path.startswith("/") or parsed.path.startswith("//"):
            parser.error("Invalid local preview alias.")
        aliases[source] = target
    handler = functools.partial(PreviewHandler, root=root, aliases=aliases)
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print("Original-style preview: http://127.0.0.1:" + str(server.server_port), flush=True)
        if staging:
            print("Isolated STAGING accounts only. Use a disposable account, not your real StudyLC login. No production data. Press Ctrl-C to stop.", flush=True)
        else:
            print("Account-free, noindex preview; press Ctrl-C to stop.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
