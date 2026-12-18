"""Command-line interface for CueLoom."""
import argparse
from dataclasses import asdict
from fractions import Fraction
import json
import os
from pathlib import Path
import sys
import tempfile

from . import __version__, clip, concat, pair, parse, render, retime, review, timestamp, wrap
from .core import FORMATS
from .batch import transform_directory


def ratio(value: str) -> Fraction:
    try:
        # Limit exponent expansion before constructing a Fraction.
        if len(value) > 32 or not set(value) <= set("0123456789./"):
            raise ValueError
        parsed = Fraction(value)
        if parsed <= 0:
            raise ValueError
        return parsed
    except (ValueError, ZeroDivisionError):
        raise argparse.ArgumentTypeError("Use a positive decimal or ratio such as 25/24") from None


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(prog="cueloom", description="Local subtitle workshop")
    root.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    commands = root.add_subparsers(dest="command", required=True)

    def common(name, description, count=None):
        cmd = commands.add_parser(name, help=description, description=description)
        cmd.add_argument("input", nargs=count, help="SRT or VTT path, or - for stdin")
        if name != "check":
            cmd.add_argument("-o", "--output", default="-", help="New path, default stdout")
            cmd.add_argument("-f", "--format", choices=FORMATS, help="Default from output suffix or SRT on stdout")
            cmd.add_argument("--force", action="store_true", help="Replace an existing output file")
        return cmd

    check = common("check", "Find readability and timing issues")
    check.add_argument("--json", action="store_true", help="Print a machine-readable report")
    check.add_argument("--width", type=int, default=42, help="Longest allowed line (default 42)")
    check.add_argument("--cps", type=int, default=20, help="Maximum characters per second (default 20)")
    edit = common("edit", "Convert, retime, extract and reflow a track")
    batch = commands.add_parser("batch", help="Convert a directory recursively into a new folder")
    batch.add_argument("source", type=Path, help="Folder of SRT and VTT files")
    batch.add_argument("destination", type=Path, help="New output folder outside the source")
    batch.add_argument("-f", "--format", choices=FORMATS, required=True)
    for cmd in (edit, batch):
        cmd.add_argument("--shift-ms", type=int, default=0, help="Signed time offset in milliseconds")
        cmd.add_argument("--scale", type=ratio, default=Fraction(1), help="Multiply times before shifting")
        cmd.add_argument("--clip", nargs=2, metavar=("FROM", "TO"), type=timestamp,
                          help="Use HH:MM:SS.mmm after retiming, rebased to zero")
        cmd.add_argument("--wrap", type=int, help="Wrap each line at this many characters")
    bilingual = common("pair", "Stack two languages using the first track's timing", 2)
    bilingual.add_argument("--tolerance-ms", type=int, default=250)
    join = common("concat", "Combine tracks end to end", "+")
    join.add_argument("--gap-ms", type=int, default=0)
    return root


def read_track(name):
    try:
        data = sys.stdin.buffer.read() if name == "-" else Path(name).read_bytes()
        return parse(data.decode("utf-8-sig"))
    except ValueError as exc:
        raise ValueError(f"{name}: {exc}") from exc


def write_result(path: str, content: str, force: bool) -> None:
    data = content.encode("utf-8")
    if path == "-":
        sys.stdout.buffer.write(data)
        return
    dest = Path(path)
    if not force:
        try:
            with dest.open("xb") as stream:
                stream.write(data)
        except FileExistsError:
            raise ValueError(f"{dest} already exists. Choose a new path or pass --force") from None
        return
    # Never truncate an input if writing a forced replacement fails midway.
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as temp:
        tmp = Path(temp.name)
        try:
            temp.write(data)
            temp.close()
            os.replace(tmp, dest)
        finally:
            tmp.unlink(missing_ok=True)


def apply_edits(cues, args):
    cues = retime(cues, args.shift_ms, args.scale)
    if args.clip:
        cues = clip(cues, *args.clip)
    if args.wrap is not None:
        cues = wrap(cues, args.wrap)
    return cues


def main(argv=None) -> int:
    args = parser().parse_args(argv)
    try:
        if args.command == "batch":
            count = transform_directory(
                args.source, args.destination, args.format, lambda rows: apply_edits(rows, args)
            )
            print(f"Converted {count} tracks")
            return 0
        names = args.input if isinstance(args.input, list) else [args.input]
        if names.count("-") > 1:
            raise ValueError("Only one input may be stdin")
        tracks = [read_track(name) for name in names]
        cues = tracks[0]
        if args.command == "check":
            issues = review(cues, args.width, args.cps)
            report = {"cues": len(cues), "end_ms": max(c.end for c in cues),
                      "findings": [asdict(issue) for issue in issues]}
            if args.json:
                print(json.dumps(report, indent=2))
            else:
                print(f"{len(cues)} cues, {len(issues)} findings")
                for issue in issues:
                    print(f"#{issue.cue} {issue.code} ({issue.value})")
            return 1 if issues else 0
        if args.command == "edit":
            cues = apply_edits(cues, args)
        elif args.command == "pair":
            cues = pair(*tracks, tolerance_ms=args.tolerance_ms)
        elif args.command == "concat":
            cues = concat(tracks, args.gap_ms)
        fmt = args.format or ("srt" if args.output == "-" else Path(args.output).suffix[1:].lower())
        if fmt not in FORMATS:
            raise ValueError("Unknown output extension. Specify --format")
        write_result(args.output, render(cues, fmt), args.force)
        return 0
    except (ValueError, OSError) as exc:
        print(f"cueloom: {exc}", file=sys.stderr)
        return 2
