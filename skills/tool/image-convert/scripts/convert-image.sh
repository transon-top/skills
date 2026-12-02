#!/usr/bin/env bash
# convert-image.sh — libvips 批量图片格式转换
# 源格式由 libvips 自动识别，目标格式由 --to 决定；默认与源文件同目录输出
set -euo pipefail

to=""
quality=""
outdir=""
dry_run=0
force=0

usage() {
  cat <<'EOF'
用法: convert-image.sh --to <格式> [选项] <文件或目录>...
  -t, --to FORMAT       目标格式: png jpg webp avif tif bmp（必填）
  -q, --quality N       编码质量 1-100；默认 jpg 85 / webp 80 / avif 60
  -o, --out DIR         输出目录，默认与源文件同目录
  -n, --dry-run         只打印计划，不写文件
  -f, --force           覆盖已存在的同名输出
  -h, --help            显示帮助
EOF
  exit "${1:-0}"
}

inputs=()
while [ $# -gt 0 ]; do
  case "$1" in
    -t|--to) to="${2:?缺少目标格式}"; shift 2 ;;
    -q|--quality) quality="${2:?缺少质量值}"; shift 2 ;;
    -o|--out) outdir="${2:?缺少输出目录}"; shift 2 ;;
    -n|--dry-run) dry_run=1; shift ;;
    -f|--force) force=1; shift ;;
    -h|--help) usage 0 ;;
    --) shift; while [ $# -gt 0 ]; do inputs+=("$1"); shift; done ;;
    -*) echo "未知选项: $1" >&2; usage 1 ;;
    *) inputs+=("$1"); shift ;;
  esac
done

[ -n "$to" ] || { echo "缺少 --to 目标格式" >&2; usage 1; }
[ ${#inputs[@]} -gt 0 ] || { echo "缺少目标文件或目录" >&2; usage 1; }

case "$to" in
  jpg|jpeg) to=jpg; ext=jpg; default_q=85 ;;
  png) ext=png; default_q="" ;;
  webp) ext=webp; default_q=80 ;;
  avif) ext=avif; default_q=60 ;;
  tif|tiff) ext=tif; default_q="" ;;
  bmp) ext=bmp; default_q="" ;;
  *) echo "不支持的目标格式: ${to}（可选 png jpg webp avif tif bmp）" >&2; exit 1 ;;
esac
q="${quality:-$default_q}"

missing=""
for tool in vips vipsheader; do
  command -v "$tool" >/dev/null 2>&1 || missing="$missing $tool"
done
if [ -n "$missing" ]; then
  echo "缺少:${missing}（libvips）" >&2
  case "$(uname -s)" in
    Darwin) echo "安装：brew install vips" >&2 ;;
    Linux)
      if command -v apt >/dev/null 2>&1; then
        echo "安装：sudo apt install libvips-tools" >&2
      elif command -v dnf >/dev/null 2>&1; then
        echo "安装：sudo dnf install vips-tools" >&2
      elif command -v pacman >/dev/null 2>&1; then
        echo "安装：sudo pacman -S libvips" >&2
      elif command -v apk >/dev/null 2>&1; then
        echo "安装：sudo apk add vips-tools" >&2
      else
        echo "用系统包管理器安装 libvips，或见 https://www.libvips.org/install.html" >&2
      fi
      ;;
    MINGW*|MSYS*|CYGWIN*)
      echo "Windows：下载 https://www.libvips.org/install.html 的 vips-dev-w64-all-*.zip，解压后把 bin 加入 PATH；脚本需在 Git Bash 或 WSL 运行" >&2
      ;;
    *)
      echo "见 https://www.libvips.org/install.html" >&2
      ;;
  esac
  exit 1
fi

# 保存参数写进文件名后缀；libvips 按 [key=value,...] 解析
case "$to" in
  png) save_opts="[compression=9,strip,filter=all]" ;;
  jpg) save_opts="[Q=$q,optimize-coding,strip]" ;;
  webp) save_opts="[Q=$q,strip]" ;;
  avif) save_opts="[Q=$q,strip]" ;;
  tif) save_opts="[compression=lzw,strip]" ;;
  bmp) save_opts="" ;;
esac

# 收集输入；目录只收顶层与子目录里的文件，不跟随符号链接
files=()
for arg in ${inputs[@]+"${inputs[@]}"}; do
  if [ -d "$arg" ]; then
    while IFS= read -r -d '' f; do
      files+=("$f")
    done < <(find "$arg" -type f ! -name '.*' -print0)
  elif [ -f "$arg" ]; then
    files+=("$arg")
  else
    echo "[skip] $arg (不存在)" >&2
  fi
done

count_ok=0
count_skip=0
count_err=0

for f in ${files[@]+"${files[@]}"}; do
  base=$(basename "$f")
  src_ext=$(printf '%s' "${base##*.}" | tr '[:upper:]' '[:lower:]')

  case "$src_ext" in
    jpg|jpeg|png|webp|avif|tif|tiff|bmp|gif|heic|heif) ;;
    *) echo "[skip] $f (不支持的源格式)"; count_skip=$((count_skip + 1)); continue ;;
  esac

  copy_only=0
  case "$src_ext:$to" in
    jpg:jpg|png:png|webp:webp|avif:avif|tif:tif|bmp:bmp)
      echo "[skip] $f (已是 $to 格式)"
      count_skip=$((count_skip + 1))
      continue
      ;;
    jpeg:jpg|tiff:tif)
      copy_only=1 ;;  # 编码相同，只统一扩展名，不重新压缩
  esac

  # 动图只取第一帧，静默丢帧不可接受，直接跳过
  pages=$(vipsheader -f n-pages "$f" 2>/dev/null) || pages=1
  if [ "${pages:-1}" -gt 1 ]; then
    echo "[skip] $f (动图多帧，转换会丢帧)"
    count_skip=$((count_skip + 1))
    continue
  fi

  if [ -n "$outdir" ]; then
    out="$outdir/${base%.*}.$ext"
  else
    out="$(dirname "$f")/${base%.*}.$ext"
  fi

  if [ -e "$out" ]; then
    if [ "$force" -eq 1 ]; then
      :
    else
      echo "[skip] $f (输出已存在: ${out}，加 -f 覆盖)"
      count_skip=$((count_skip + 1))
      continue
    fi
  fi

  if [ "$dry_run" -eq 1 ]; then
    echo "[dry-run] $f -> $out"
    count_ok=$((count_ok + 1))
    continue
  fi

  if [ -n "$outdir" ]; then mkdir -p "$outdir"; fi
  tmp="$out.tmp-$$.$ext"
  errfile=$(mktemp)
  if [ "$copy_only" -eq 1 ]; then
    # .jpeg/.tiff 与目标编码完全一致，复制比重压好，字节不变、无二次损失
    rc=0
    cp -p "$f" "$tmp" 2>"$errfile" || rc=$?
  else
    # JPEG 不支持透明通道，带 alpha 的图先铺白底；alpha 只可能在第 2 或第 4 通道
    bands=$(vipsheader -f bands "$f" 2>/dev/null) || bands=0
    if [ "$to" = jpg ] && { [ "${bands:-0}" -eq 2 ] || [ "${bands:-0}" -eq 4 ]; }; then
      rc=0
      vips flatten "$f" "$tmp$save_opts" --background "255 255 255" 2>"$errfile" || rc=$?
    else
      rc=0
      vips copy "$f" "$tmp$save_opts" 2>"$errfile" || rc=$?
    fi
  fi

  if [ "$rc" -eq 0 ]; then
    before=$(wc -c <"$f")
    after=$(wc -c <"$tmp")
    mv "$tmp" "$out"
    count_ok=$((count_ok + 1))
    echo "[ok] $f -> $out: $before -> $after bytes"
  else
    echo "[error] $f: $(tr '\n' ' ' <"$errfile")" >&2
    count_err=$((count_err + 1))
    rm -f "$tmp"
  fi
  rm -f "$errfile"
done

echo
if [ $((count_ok + count_skip + count_err)) -eq 0 ]; then
  echo "没有找到可处理的图片。"
  exit 0
fi

label=""
[ "$dry_run" -eq 1 ] && label="[dry-run] "
echo "${label}转换 ${count_ok}，跳过 ${count_skip}，失败 ${count_err}"
