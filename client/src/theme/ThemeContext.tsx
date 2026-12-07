import { ConfigProvider, theme as antdTheme } from 'antd';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

interface ThemeValue {
  dark: boolean;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue>({ dark: false, toggle: () => {} });

const startDark = () => {
  try {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
  } catch {
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
};

const tokens = (dark: boolean) => ({
  algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: dark ? '#E3A6CF' : '#5A1F4B',
    colorInfo: dark ? '#E3A6CF' : '#5A1F4B',
    colorSuccess: dark ? '#8FCB7A' : '#2F6B1F',
    colorWarning: dark ? '#EBA56E' : '#93480C',
    colorError: dark ? '#F2938A' : '#AD2A25',
    colorBgBase: dark ? '#17121A' : '#F4F1EE',
    colorBgContainer: dark ? '#201923' : '#FFFDFC',
    colorBgElevated: dark ? '#28202B' : '#FFFDFC',
    colorTextBase: dark ? '#F0EAF0' : '#231521',
    colorBorder: dark ? '#524452' : '#C4B6BE',
    colorBorderSecondary: dark ? '#3A2F3A' : '#E0D8DC',
    colorTextPlaceholder: dark ? '#9A8A98' : '#76667A',
    borderRadius: 8,
    controlHeight: 44,
    fontFamily: "'Atkinson Hyperlegible Next', 'Atkinson Hyperlegible', 'Mina', system-ui, sans-serif",
    fontSize: 15,
  },
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(startDark);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#17121A' : '#5A1F4B');
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch {
    }
  }, [dark]);

  const value = useMemo(() => ({ dark, toggle: () => setDark((d) => !d) }), [dark]);

  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider theme={tokens(dark)}>{children}</ConfigProvider>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
