import { useEffect, useState } from 'react';
import { ROUTE_ALIASES } from '../lib/routeTree';

export function useHashRoute(defaultRoute: string) {
  // 去掉 `?a=..&b=..` 等 hash 查詢參數，頁面自己用 window.location.hash 讀
  const read = () => {
    const [path, ...query] = window.location.hash.replace(/^#\/?/, '').split('?');
    const alias = ROUTE_ALIASES[path];
    // 網址列一併換成新路徑（replaceState 不會再觸發 hashchange），依路由取名的欄位設定才一致
    if (alias) window.history.replaceState(null, '', `#/${[alias, ...query].join('?')}`);
    return alias || path || defaultRoute;
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHashChange = () => setRoute(read());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  return route;
}

