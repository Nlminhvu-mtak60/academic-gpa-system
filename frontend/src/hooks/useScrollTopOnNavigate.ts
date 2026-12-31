import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** The layouts scroll inside <main>, which outlives page changes: start each page from its top. */
export function useScrollTopOnNavigate() {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [pathname]);
  return ref;
}
