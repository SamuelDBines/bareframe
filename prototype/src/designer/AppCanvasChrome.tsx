import { createContext, useContext, type ReactNode } from 'react';

export type AppCanvasChromeValue = {
  projectId?: string;
  showShare?: boolean;
  /** Designed without an account: kept in this browser until the person signs in. */
  draft?: boolean;
  /** Canvas sits inside a scrolling page (examples): plain scroll scrolls the page, not the map. */
  embedded?: boolean;
};

const AppCanvasChromeContext = createContext<AppCanvasChromeValue>({});

export function AppCanvasChromeProvider({
  value,
  children,
}: {
  value: AppCanvasChromeValue;
  children: ReactNode;
}) {
  return <AppCanvasChromeContext.Provider value={value}>{children}</AppCanvasChromeContext.Provider>;
}

export function useAppCanvasChrome() {
  return useContext(AppCanvasChromeContext);
}
