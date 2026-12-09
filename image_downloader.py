#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
download_sheets.py
拖曳 release_YYYY_MMDD.js (或任一 release*.js) 進來後：
1. 讀取檔案內部 IMAGE_SHEET 的 url
2. 以 https://data.mo.ee/ 作為 base 下載到 ./sheet/ 目錄，檔名轉小寫（子資料夾如 wearable/ 保留）
"""
import re
import sys
import time
from pathlib import Path

import requests

RETRIES = 3  # 單張下載失敗的重試次數，間隔 1、2、4 秒


def parse_image_urls(text: str) -> list[str]:
    block = re.search(r"IMAGE_SHEET\s*=\s*\{(.*?)\}\s*;", text, flags=re.S)
    if not block:
        sys.exit("找不到 IMAGE_SHEET 內容")
    return re.findall(r'url:"([^"]+)"', block.group(1))


def local_path(out_dir: Path, rel: str) -> Path:
    """sheet/xxx.png → out_dir/xxx.png；sheet/wearable/xxx.png → out_dir/wearable/xxx.png。

    只用檔名會讓 sheet/archery.png（物品圖）與 sheet/wearable/archery.png（角色穿戴圖）
    互相覆蓋或被「已存在」跳過，穿戴圖就會讀到物品圖。子資料夾因此要保留。
    """
    parts = [part.lower() for part in Path(rel.lstrip("/")).parts]
    if parts and parts[0] == "sheet":
        parts = parts[1:]
    return out_dir.joinpath(*parts)


def download(urls: list[str], root: Path):
    base = "https://data.mo.ee/"
    out_dir = root / "sheet"
    out_dir.mkdir(exist_ok=True)

    s = requests.Session()
    for rel in urls:
        full = base + rel.lstrip("/")
        dst = local_path(out_dir, rel)
        fname = dst.relative_to(out_dir).as_posix()
        if dst.exists():
            print(f"✓ 已存在 {fname}，跳過")
            continue
        print(f"↓ 下載 {fname}...", end=" ")
        for attempt in range(RETRIES + 1):
            try:
                r = s.get(full, timeout=30)
                r.raise_for_status()
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_bytes(r.content)
                print("完成")
                break
            except Exception as e:
                if attempt == RETRIES:
                    print(f"失敗 ({e})")
                else:
                    time.sleep(2**attempt)


def main():
    if len(sys.argv) < 2:
        sys.exit("請把 release_*.js 拖曳到本程式上執行")
    js_path = Path(sys.argv[1]).resolve()
    if not js_path.exists():
        sys.exit("檔案不存在")

    txt = js_path.read_text(encoding="utf-8", errors="ignore")
    urls = parse_image_urls(txt)
    print(f"共 {len(urls)} 個圖檔")
    download(urls, Path(__file__).parent)


if __name__ == "__main__":
    main()