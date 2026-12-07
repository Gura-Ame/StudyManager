import { useEffect, useRef, type ReactNode } from 'react';
import { EDITABLE_THEME_TOKENS, type ThemePresetId } from '@/core/registries/themeRegistry';

interface ThemeProviderProps {
  theme: ThemePresetId;
  customTokens: Record<string, string>;
  children: ReactNode;
}

export function ThemeProvider({ theme, customTokens, children }: ThemeProviderProps) {
  const appliedKeysRef = useRef<string[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;

    for (const prevKey of appliedKeysRef.current) {
      root.style.removeProperty(prevKey);
    }

    const nextKeys: string[] = [];
    for (const token of EDITABLE_THEME_TOKENS) {
      const value = customTokens[token];
      if (value && value.trim()) {
        root.style.setProperty(token, value.trim());
        nextKeys.push(token);
      }
    }
    appliedKeysRef.current = nextKeys;
  }, [customTokens]);

  return <>{children}</>;
}
