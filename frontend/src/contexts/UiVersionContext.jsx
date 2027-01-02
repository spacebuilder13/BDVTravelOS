import React, { createContext, useCallback, useContext, useLayoutEffect, useState } from 'react';

// "Try V16" is a choice each person makes in their own browser. The current
// version stays the default until every V16 screen is ready.
const STORAGE_KEY = 'travelos-ui';
const UiVersionContext = createContext({ isV16: false, setV16: () => {} });

function savedChoice() {
  try { return localStorage.getItem(STORAGE_KEY) === 'v16'; } catch { return false; }
}

export function UiVersionProvider({ children }) {
  const [isV16, setIsV16] = useState(savedChoice);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('v16', isV16);
  }, [isV16]);

  const setV16 = useCallback((on) => {
    setIsV16(on);
    try { localStorage.setItem(STORAGE_KEY, on ? 'v16' : 'current'); } catch { /* the choice lasts until reload */ }
  }, []);

  return <UiVersionContext.Provider value={{ isV16, setV16 }}>{children}</UiVersionContext.Provider>;
}

export const useUiVersion = () => useContext(UiVersionContext);
