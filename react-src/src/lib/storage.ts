/** localStorage 讀寫：不可用（隱私模式、容量滿、被封鎖）時回 null／略過，不讓頁面壞掉 */
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 無痕模式或容量已滿時不影響操作，只是不會被記住
  }
}
