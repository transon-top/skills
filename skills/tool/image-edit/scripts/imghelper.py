#!/usr/bin/env python3
"""image-edit 的确定性杂活：给图片摸底、找能写出指定文字的字体。

用法:
    python imghelper.py info IMAGE [IMAGE ...]
    python imghelper.py fonts [--text "要显示的文字"] [--lang zh] [--limit N] [--all]

只依赖 Pillow（pip install Pillow 或 uv run --with pillow python imghelper.py ...）。
字体索引由 Pillow 逐字面探测，因为 fontconfig 的 index 与 Pillow 的 index 顺序并不一致。
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

FONT_EXTS = {".ttf", ".otf", ".ttc", ".otc"}
PROBE_SIZE = 24
MISSING_PROBE = "\U0010ffff"  # 非字符，保证命中 .notdef


def cmd_info(args) -> int:
    from PIL import Image

    bad = 0
    for p in args.images:
        row: dict = {"file": os.path.abspath(p)}
        try:
            with Image.open(p) as im:
                row["format"] = im.format
                row["size"] = list(im.size)
                row["mode"] = im.mode
                frames = getattr(im, "n_frames", 1)
                row["frames"] = frames
                if frames > 1:
                    row["animated"] = bool(getattr(im, "is_animated", False))
                    row["frame_duration_ms"] = im.info.get("duration")
                row["alpha"] = "A" in im.getbands() or "transparency" in im.info
                try:
                    exif = im.getexif()
                    if exif:
                        row["exif_tags"] = len(exif)
                        orientation = exif.get(274)
                        if orientation:
                            row["exif_orientation"] = orientation
                except Exception:
                    pass
                dpi = im.info.get("dpi")
                if dpi:
                    try:
                        row["dpi"] = [round(float(v)) for v in dpi]
                    except Exception:
                        pass
                if im.info.get("icc_profile"):
                    row["icc_profile_bytes"] = len(im.info["icc_profile"])
                if getattr(im, "text", None):
                    row["text_chunk_keys"] = sorted(im.text.keys())
            row["bytes"] = os.path.getsize(p)
        except Exception as exc:  # 让批量摸底不因单张坏图中断
            row["error"] = f"{type(exc).__name__}: {exc}"
            bad += 1
        print(json.dumps(row, ensure_ascii=False))
    return 1 if bad else 0


def _is_ignorable(ch: str) -> bool:
    if ch in "\ufe0e\ufe0f\u200d":
        return True
    return unicodedata.category(ch)[0] in "ZCM" or unicodedata.category(ch) == "Cc"


def _fc_list(pattern: str | None) -> list[str]:
    fc = shutil.which("fc-list")
    if not fc:
        return []
    cmd = [fc] + ([pattern] if pattern else []) + ["--format", "%{file}\n"]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout
    except Exception:
        return []
    seen: dict[str, None] = {}
    for line in out.splitlines():
        line = line.strip()
        if line and Path(line).suffix.lower() in FONT_EXTS and Path(line).is_file():
            seen.setdefault(line)
    return list(seen)


def _scan_dirs() -> list[str]:
    home = Path.home()
    if sys.platform == "darwin":
        roots = [home / "Library/Fonts", Path("/Library/Fonts"), Path("/System/Library/Fonts")]
    elif os.name == "nt":
        roots = [Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts",
                 Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/Windows/Fonts"]
    else:
        roots = [home / ".fonts", home / ".local/share/fonts", Path("/usr/local/share/fonts"), Path("/usr/share/fonts")]
    found: list[str] = []
    for root in roots:
        if root.is_dir():
            found += [str(p) for p in root.rglob("*") if p.suffix.lower() in FONT_EXTS]
    return found


def _has_cjk(text: str) -> bool:
    return any(unicodedata.name(c, "").startswith("CJK") or unicodedata.east_asian_width(c) in "WF" for c in text)


_CJK_HINTS = ("NotoSansCJK", "NotoSerifCJK", "NotoSansSC", "NotoSerifSC", "PingFang", "Hiragino Sans GB",
              "STHeiti", "Heiti", "Songti", "STSong", "SourceHan", "Arial Unicode", "SimHei", "SimSun",
              "YaHei", "WenQuanYi", "DroidSansFallback", "LXGW", "AlibabaPuHuiTi", "HarmonyOS")
_LATIN_HINTS = ("Helvetica", "Arial", "Georgia", "Times", "Menlo", "SFNS", "Inter", "DejaVu", "Liberation", "NotoSans-")


def _face_order(paths: list[str], cjk: bool) -> list[str]:
    hints = _CJK_HINTS if cjk else _LATIN_HINTS
    return sorted(paths, key=lambda p: (not any(h.lower() in os.path.basename(p).lower() for h in hints), p))


def _faces(path: str):
    from PIL import ImageFont

    index = 0
    while index < 64:
        try:
            font = ImageFont.truetype(path, PROBE_SIZE, index=index)
        except Exception:
            break
        yield index, font
        index += 1


def _mask_sig(font, ch: str):
    try:
        mask = font.getmask(ch)
    except Exception:  # 个别字体对未知码位会抛错，视作无法判断
        return None
    return mask.size, bytes(mask)


def _missing(font, chars: list[str], notdef) -> list[str] | None:
    """返回缺失字符列表；None 表示该字体在探测中出错，直接跳过。"""
    if notdef is None:
        return None
    for c in chars:
        sig = _mask_sig(font, c)
        if sig is None or sig == notdef:
            return [c]
    return []


_CJK_FAMILY_FAVOR = ("Noto Sans CJK SC", "PingFang SC", "Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei",
                     "Hiragino Sans GB", "Heiti SC", "STHeiti", "Songti SC", "SimSun", "Noto Serif CJK SC")
_LATIN_FAMILY_FAVOR = ("Helvetica Neue", "Helvetica", "Arial", "Arial Unicode MS", "Inter", "Georgia", "Times New Roman",
                       "Menlo", "SF Pro Text", "SF Pro Display", "DejaVu Sans", "Liberation Sans", "Noto Sans")


def _family_rank(family: str, cjk: bool) -> int:
    favor = _CJK_FAMILY_FAVOR if cjk else _LATIN_FAMILY_FAVOR
    if family in favor:
        return favor.index(family)
    if cjk:
        return 50 if any(k in family for k in (" SC", "GB", "Simplified")) else 60
    return 50 if not any(k in family for k in ("CJK", "Mono CJK")) else 60


def _style_rank(style: str) -> int:
    for rank, name in enumerate(("Regular", "Medium", "SemiBold", "Semibold", "Bold", "DemiLight", "Light", "Black", "Thin")):
        if name.lower() in style.lower():
            return rank
    return 9


def cmd_fonts(args) -> int:
    text = args.text or ""
    chars = [c for c in dict.fromkeys(text) if not _is_ignorable(c)]
    cjk = _has_cjk(text)

    files: list[str] = []
    pattern = None
    if args.lang:
        pattern = f":lang={args.lang}"
    elif text:
        probe = next((c for c in chars if ord(c) > 0x2E7F), chars[0] if chars else None)
        if probe:
            pattern = f":charset={ord(probe):x}"
    if pattern:
        files = _fc_list(pattern)
    if not files:
        files = _scan_dirs()
    if args.lang and not args.text:
        # 用常见简体字抽检，避免同文件里日韩字面混进来
        if args.lang.lower() in ("zh", "zh-cn", "zh-hans"):
            chars = list(dict.fromkeys("中文简体汉字"))
        cjk = True

    rows: list[tuple[int, int, str, int, str, str]] = []
    for path in _face_order(files, cjk):
        for index, font in _faces(path):
            try:
                family, style = font.getname()
            except Exception:
                continue
            if chars:
                notdef = _mask_sig(font, MISSING_PROBE)
                missing = _missing(font, chars, notdef)
                if missing is None or missing:
                    continue
            rows.append((_family_rank(family, cjk), _style_rank(style), family, index, style, path))
        if not args.all and len(rows) >= 2000:
            break

    rows.sort()
    total = len(rows)
    shown = rows if args.all else rows[: args.limit]
    if not shown:
        print("没有找到覆盖全部字符的字体。去掉生僻字/emoji 再试，或检查 fc-list 是否存在。", file=sys.stderr)
        return 1
    label = f"覆盖「{text}」" if text else (f"lang={args.lang}" if args.lang else "全部")
    hint = "# " + label + f" 的字体字面，共 {total} 个，显示 {len(shown)} 个（--all 看全部）"
    print(hint)
    print("# path\tindex\tfamily\tstyle   →  ImageFont.truetype(path, size, index=index)")
    for _, _, family, index, style, path in shown:
        print(f"{path}\t{index}\t{family}\t{style}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="image-edit 辅助：图片摸底、字体查找")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_info = sub.add_parser("info", help="报告图片的格式、尺寸、模式、帧数、EXIF 方向、透明通道等")
    p_info.add_argument("images", nargs="+")
    p_info.set_defaults(func=cmd_info)

    p_fonts = sub.add_parser("fonts", help="列出能覆盖指定文字的字体路径与 Pillow 字面索引")
    p_fonts.add_argument("--text", help="要显示的文字；只列出覆盖其中全部字符的字体")
    p_fonts.add_argument("--lang", help="按语言过滤候选字体文件，如 zh、en、ja")
    p_fonts.add_argument("--limit", type=int, default=16, help="最多显示多少行，默认 16")
    p_fonts.add_argument("--all", action="store_true", help="显示全部匹配")
    p_fonts.set_defaults(func=cmd_fonts)

    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
