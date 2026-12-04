import { useEffect, useState } from 'react';

export function useHashRoute(defaultRoute: string) {
  // 去掉 `?a=..&b=..` 等 hash 查詢參數，頁面自己用 window.location.hash 讀
  const read = () => window.location.hash.replace(/^#\/?/, '').split('?')[0] || defaultRoute;
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHashChange = () => setRoute(read());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return route;
}

