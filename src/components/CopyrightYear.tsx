import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};
const currentYear = () => String(new Date().getFullYear());
// A static build may be served in a later year. Hydrate its original value first.
const buildYear = () => typeof document === 'undefined'
  ? currentYear()
  : document.getElementById('copyright-year')?.textContent ?? currentYear();

export function CopyrightYear() {
  const year = useSyncExternalStore(subscribe, currentYear, buildYear);
  return <time id="copyright-year">{year}</time>;
}
