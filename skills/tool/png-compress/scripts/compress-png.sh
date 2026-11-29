#!/usr/bin/env bash
# compress-png.sh — 本地 TinyPNG 等价物
# pngquant 有损量化 -> oxipng 无损收尾，原地替换
set -euo pipefail

quality="65-80"
speed=4
dry_run=0
backup=0

usage() {
  cat <<'EOF'
用法: compress-png.sh [选项] <文件或目录>...
  -q, --quality MIN-MAX   质量范围，默认 65-80
  -s, --speed N           pngquant 速度 1-11，默认 4
  -n, --dry-run           只报告收益，不修改文件
  -b, --backup            替换前把原图备份为 <文件名>.bak
  -h, --help              显示帮助
EOF
  exit "${1:-0}"
}

while [ $# -gt 0 ]; do
  case "$1" in
    -q|--quality) quality="${2:?缺少质量范围}"; shift 2 ;;
    -s|--speed) speed="${2:?缺少速度值}"; shift 2 ;;
    -n|--dry-run) dry_run=1; shift ;;
    -b|--backup) backup=1; shift ;;
    -h|--help) usage 0 ;;
    --) shift; break ;;
    -*) echo "未知选项: $1" >&2; usage 1 ;;
    *) break ;;
  esac
done

[ $# -gt 0 ] || { echo "缺少目标文件或目录" >&2; usage 1; }

for tool in pngquant oxipng; do
  command -v "$tool" >/dev/null 2>&1 || {
    echo "缺少 $tool。安装：brew install pngquant oxipng" >&2
    exit 1
  }
done

total_before=0
total_after=0
count_ok=0
count_skip=0
count_err=0

while IFS= read -r -d '' f; do
  # APNG 带 acTL 块；pngquant 会静默丢掉除第一帧外的所有帧
  if LC_ALL=C grep -qa 'acTL' "$f"; then
    echo "[skip] $f (APNG)"
    count_skip=$((count_skip + 1))
    continue
  fi

  dir=$(dirname "$f")
  base=$(basename "$f")
  tmp="$dir/.${base}.tmp-opt.png"
  errfile=$(mktemp)
  before=$(wc -c <"$f")

  if pngquant --quality="$quality" --speed="$speed" --strip \
       --skip-if-larger --force --output "$tmp" "$f" 2>"$errfile"; then
    :
  else
    rc=$?
    if [ "$rc" -eq 99 ]; then
      echo "[skip] $f (压缩不划算或质量不达标)"
      count_skip=$((count_skip + 1))
    else
      echo "[error] $f: $(tr '\n' ' ' <"$errfile")" >&2
      count_err=$((count_err + 1))
    fi
    rm -f "$errfile" "$tmp"
    continue
  fi
  rm -f "$errfile"

  if ! oxipng -q -o 4 --strip safe --preserve "$tmp"; then
    echo "[error] $f: oxipng 失败" >&2
    count_err=$((count_err + 1))
    rm -f "$tmp"
    continue
  fi

  after=$(wc -c <"$tmp")
  total_before=$((total_before + before))
  total_after=$((total_after + after))
  count_ok=$((count_ok + 1))

  if [ "$dry_run" -eq 1 ]; then
    echo "[dry-run] $f: $before -> $after bytes"
    rm -f "$tmp"
  else
    if [ "$backup" -eq 1 ]; then
      cp -p "$f" "$f.bak"
    fi
    mv "$tmp" "$f"
    echo "[ok] $f: $before -> $after bytes"
  fi
done < <(find "$@" -type f -iname '*.png' ! -name '.*' -print0)

echo
if [ $((count_ok + count_skip + count_err)) -eq 0 ]; then
  echo "没有找到 PNG 文件。"
  exit 0
fi

saved=$((total_before - total_after))
pct=0
if [ "$total_before" -gt 0 ]; then
  pct=$((saved * 100 / total_before))
fi
label=""
if [ "$dry_run" -eq 1 ]; then
  label="[dry-run] "
fi
echo "${label}处理 ${count_ok}，跳过 ${count_skip}，失败 ${count_err}"
if [ "$count_ok" -gt 0 ]; then
  echo "${label}合计 ${total_before} -> ${total_after} bytes，节省 ${saved} bytes (${pct}%)"
fi
