import { useEffect, useState } from 'react';

export interface Route {
  name: string;
  params?: Record<string, string>;
}

export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parse(location.hash));

  useEffect(() => {
    const onHash = () => setRoute(parse(location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (r: Route) => {
    const q = r.params ? `?${new URLSearchParams(r.params).toString()}` : '';
    location.hash = `#/${r.name}${q}`;
    setRoute(r);
  };

  return [route, navigate];
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  if (!raw) return { name: 'home' };
  const [name, query] = raw.split('?');
  const params: Record<string, string> = {};
  if (query) for (const [k, v] of new URLSearchParams(query)) params[k] = v;
  return { name, params };
}
