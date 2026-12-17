import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppTheme = 'dark' | 'light';
export type SiteLanguage = 'bn' | 'en';

export type ThemePresetId =
  | 'apex-academy'
  | 'obsidian-gold'
  | 'emerald-scholar'
  | 'royal-sapphire'
  | 'academic-indigo'
  | 'crimson-editorial'
  | 'teal-modern';

export type SiteFontId =
  | 'hind-siliguri'
  | 'noto-sans-bengali'
  | 'anek-bangla'
  | 'noto-serif-bengali'
  | 'tiro-bangla'
  | 'baloo-da-2'
  | 'mina'
  | 'inter'
  | 'plus-jakarta-sans'
  | 'poppins'
  | 'roboto';

export interface ThemePresetMeta {
  id: ThemePresetId;
  nameBn: string;
  descriptionBn: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchBgDark: string;
  swatchBgLight: string;
}

export interface SiteFontOption {
  id: SiteFontId;
  name: string;
  labelBn: string;
  category: 'bangla' | 'global';
  cssFamily: string;
  sampleBn: string;
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'apex-academy',
    nameBn: 'অ্যাপেক্স একাডেমি — নেভি ও অরেঞ্জ (ডিফল্ট)',
    descriptionBn: 'ডিপ অক্সফোর্ড নেভি, ক্রিস্প হোয়াইট কার্ড এবং ভাইব্রেন্ট একাডেমিক অরেঞ্জ প্রিমিয়াম কোচিং থিম',
    swatchPrimary: '#F57C1F',
    swatchSecondary: '#0B1A33',
    swatchBgDark: '#0B1A33',
    swatchBgLight: '#F7F8FA',
  },
  {
    id: 'obsidian-gold',
    nameBn: 'অবসিডিয়ান গোল্ড',
    descriptionBn: 'ক্ল্যাসিক গাঢ় অবসিডিয়ান ও ব্রাশড গোল্ড একাডেমিক স্টাইল',
    swatchPrimary: '#D4A853',
    swatchSecondary: '#EAC779',
    swatchBgDark: '#07090C',
    swatchBgLight: '#F8F6F1',
  },
  {
    id: 'emerald-scholar',
    nameBn: 'এমেরাল্ড স্কলার',
    descriptionBn: 'সতেজ পান্না সবুজ — শিক্ষাপ্রতিষ্ঠান ও পাঠ্যবই অনুপ্রাণিত থিম',
    swatchPrimary: '#10B981',
    swatchSecondary: '#34D399',
    swatchBgDark: '#060C0A',
    swatchBgLight: '#F3FAF7',
  },
  {
    id: 'royal-sapphire',
    nameBn: 'রয়্যাল স্যাফায়ার',
    descriptionBn: 'বিশ্বাসযোগ্য ও পরিষ্কার নীল একাডেমিক পোর্টাল থিম',
    swatchPrimary: '#3B82F6',
    swatchSecondary: '#60A5FA',
    swatchBgDark: '#060A12',
    swatchBgLight: '#F3F7FD',
  },
  {
    id: 'academic-indigo',
    nameBn: 'একাডেমিক ইন্ডিগো',
    descriptionBn: 'আধুনিক SaaS এডটেক ও কোচিং প্ল্যাটফর্ম থিম',
    swatchPrimary: '#6366F1',
    swatchSecondary: '#818CF8',
    swatchBgDark: '#080814',
    swatchBgLight: '#F5F5FE',
  },
  {
    id: 'crimson-editorial',
    nameBn: 'ক্রিমসন এডিটোরিয়াল',
    descriptionBn: 'অভিজাত বিশ্ববিদ্যালয় ও প্রকাশনা অনুপ্রাণিত রুবি থিম',
    swatchPrimary: '#E11D48',
    swatchSecondary: '#FB7185',
    swatchBgDark: '#0E070A',
    swatchBgLight: '#FDF4F6',
  },
  {
    id: 'teal-modern',
    nameBn: 'টিল মডার্ন',
    descriptionBn: 'প্রশান্তিদায়ক টিল-সায়ান দীর্ঘ সময় পড়ার উপযোগী থিম',
    swatchPrimary: '#14B8A6',
    swatchSecondary: '#2DD4BF',
    swatchBgDark: '#060D0D',
    swatchBgLight: '#F2FAFA',
  },
];

export const SITE_FONT_OPTIONS: SiteFontOption[] = [
  {
    id: 'inter',
    name: 'Inter',
    labelBn: 'Inter (আধুনিক ইংলিশ ওয়েব ফন্ট — ডিফল্ট)',
    category: 'global',
    cssFamily: '"Inter", "Plus Jakarta Sans", "Noto Sans Bengali", ui-sans-serif, system-ui, sans-serif',
    sampleBn: 'Academic Question Bank & বাংলা প্রশ্নপত্র — 1, 13, 24, 2026',
  },
  {
    id: 'plus-jakarta-sans',
    name: 'Plus Jakarta Sans',
    labelBn: 'Plus Jakarta Sans (প্রিমিয়াম ইংলিশ ওয়েব ফন্ট)',
    category: 'global',
    cssFamily: '"Plus Jakarta Sans", "Inter", "Noto Sans Bengali", ui-sans-serif, system-ui, sans-serif',
    sampleBn: 'Academic Question Bank & বাংলা প্রশ্নপত্র — 1, 13, 24, 2026',
  },
  {
    id: 'poppins',
    name: 'Poppins',
    labelBn: 'Poppins (জনপ্রিয় জ্যামিতিক ইংলিশ ফন্ট)',
    category: 'global',
    cssFamily: '"Poppins", "Inter", "Noto Sans Bengali", ui-sans-serif, sans-serif',
    sampleBn: 'Academic Question Bank & বাংলা প্রশ্নপত্র — 1, 13, 24, 2026',
  },
  {
    id: 'roboto',
    name: 'Roboto',
    labelBn: 'Roboto (ক্ল্যাসিক গুগল ইংলিশ ফন্ট)',
    category: 'global',
    cssFamily: '"Roboto", "Inter", "Noto Sans Bengali", ui-sans-serif, sans-serif',
    sampleBn: 'Academic Question Bank & বাংলা প্রশ্নপত্র — 1, 13, 24, 2026',
  },
  {
    id: 'noto-sans-bengali',
    name: 'Noto Sans Bengali',
    labelBn: 'নোটো স্যান্স বাংলা (পাঠ্যবই মান)',
    category: 'bangla',
    cssFamily: '"Noto Sans Bengali", "Inter", ui-sans-serif, system-ui, sans-serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'noto-serif-bengali',
    name: 'Noto Serif Bengali',
    labelBn: 'নোটো সেরিফ বাংলা (বই ও পত্রিকার স্পষ্ট ফন্ট)',
    category: 'bangla',
    cssFamily: '"Noto Serif Bengali", "Noto Sans Bengali", serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'tiro-bangla',
    name: 'Tiro Bangla',
    labelBn: 'তিরো বাংলা (ক্ল্যাসিক ছাপাখানার বাংলা)',
    category: 'bangla',
    cssFamily: '"Tiro Bangla", "Noto Sans Bengali", serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'anek-bangla',
    name: 'Anek Bangla',
    labelBn: 'অনেক বাংলা (মডার্ন ইউআই বাংলা)',
    category: 'bangla',
    cssFamily: '"Anek Bangla", "Noto Sans Bengali", sans-serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'baloo-da-2',
    name: 'Baloo Da 2',
    labelBn: 'বালু দা ২ (রাউন্ডেড ও বন্ধুত্বপূর্ণ বাংলা)',
    category: 'bangla',
    cssFamily: '"Baloo Da 2", "Noto Sans Bengali", sans-serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'mina',
    name: 'Mina',
    labelBn: 'মীনা (জ্যামিতিক মডার্ন বাংলা)',
    category: 'bangla',
    cssFamily: '"Mina", "Noto Sans Bengali", sans-serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
  {
    id: 'hind-siliguri',
    name: 'Hind Siliguri',
    labelBn: 'হিন্দ শিলিগুড়ি (কমপ্যাক্ট বাংলা)',
    category: 'bangla',
    cssFamily: '"Hind Siliguri", "Noto Sans Bengali", ui-sans-serif, system-ui, sans-serif',
    sampleBn: 'বাংলাদেশ শিক্ষাবোর্ডের আধুনিক প্রশ্নপত্র তৈরি — ১, ১৩, ২৪, ১০০',
  },
];

export const FONT_SIZE_PRESETS: Array<{ labelBn: string; scale: number; pctLabel: string }> = [
  { labelBn: 'ছোট', scale: 0.94, pctLabel: '৯৪%' },
  { labelBn: 'স্বাভাবিক', scale: 1.0, pctLabel: '১০০%' },
  { labelBn: 'আরামদায়ক', scale: 1.06, pctLabel: '১০৬%' },
  { labelBn: 'বড়', scale: 1.12, pctLabel: '১১২%' },
  { labelBn: 'খুব বড়', scale: 1.2, pctLabel: '১২০%' },
];

interface StoredAppearance {
  theme: AppTheme;
  themePreset: ThemePresetId;
  fontFamilyId: SiteFontId;
  fontSizeScale: number;
  siteLang: SiteLanguage;
}

interface ThemeContextValue {
  theme: AppTheme;
  themePreset: ThemePresetId;
  fontFamilyId: SiteFontId;
  fontSizeScale: number;
  siteLang: SiteLanguage;
  toggleTheme: () => void;
  setTheme: (next: AppTheme) => void;
  setThemePreset: (preset: ThemePresetId) => void;
  setFontFamilyId: (fontId: SiteFontId) => void;
  setFontSizeScale: (scale: number) => void;
  setSiteLang: (lang: SiteLanguage) => void;
  toggleSiteLang: () => void;
  resetAppearance: () => void;
}

const APPEARANCE_STORAGE_KEY = 'qb_ui_appearance_v6';
const LEGACY_V5_STORAGE_KEY = 'qb_ui_appearance_v5';
const LEGACY_V4_STORAGE_KEY = 'qb_ui_appearance_v4';
const LEGACY_V3_STORAGE_KEY = 'qb_ui_appearance_v3';

const DEFAULT_APPEARANCE: StoredAppearance = {
  theme: 'light',
  themePreset: 'apex-academy',
  fontFamilyId: 'inter',
  fontSizeScale: 1.0,
  siteLang: 'en',
};

const ThemeContext = createContext<ThemeContextValue>({
  ...DEFAULT_APPEARANCE,
  toggleTheme: () => undefined,
  setTheme: () => undefined,
  setThemePreset: () => undefined,
  setFontFamilyId: () => undefined,
  setFontSizeScale: () => undefined,
  setSiteLang: () => undefined,
  toggleSiteLang: () => undefined,
  resetAppearance: () => undefined,
});

function readStoredAppearance(): StoredAppearance {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredAppearance>;
      const validTheme: AppTheme = parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'light';
      const validPreset = THEME_PRESETS.some((p) => p.id === parsed.themePreset)
        ? (parsed.themePreset as ThemePresetId)
        : 'apex-academy';
      const validLang: SiteLanguage = parsed.siteLang === 'bn' || parsed.siteLang === 'en' ? parsed.siteLang : 'en';
      const validFont = SITE_FONT_OPTIONS.some((f) => f.id === parsed.fontFamilyId)
        ? (parsed.fontFamilyId as SiteFontId)
        : validLang === 'en'
          ? 'inter'
          : 'noto-sans-bengali';
      const scaleNum = typeof parsed.fontSizeScale === 'number' && Number.isFinite(parsed.fontSizeScale)
        ? Math.min(1.25, Math.max(0.88, parsed.fontSizeScale))
        : 1.0;
      return {
        theme: validTheme,
        themePreset: validPreset,
        fontFamilyId: validFont,
        fontSizeScale: scaleNum,
        siteLang: validLang,
      };
    }

    const legacyRaw =
      window.localStorage.getItem(LEGACY_V5_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_V4_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_V3_STORAGE_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<StoredAppearance>;
      const validTheme: AppTheme = parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'light';
      const validPreset = THEME_PRESETS.some((p) => p.id === parsed.themePreset)
        ? (parsed.themePreset as ThemePresetId)
        : 'apex-academy';
      const chosenObj = SITE_FONT_OPTIONS.find((f) => f.id === parsed.fontFamilyId);
      const migratedFont: SiteFontId =
        chosenObj && chosenObj.category === 'global' ? chosenObj.id : 'inter';
      const scaleNum = typeof parsed.fontSizeScale === 'number' && Number.isFinite(parsed.fontSizeScale)
        ? Math.min(1.25, Math.max(0.88, parsed.fontSizeScale))
        : 1.0;
      return {
        theme: validTheme,
        themePreset: validPreset,
        fontFamilyId: migratedFont,
        fontSizeScale: scaleNum,
        siteLang: 'en',
      };
    }
  } catch {
    // ignore storage access errors
  }
  return DEFAULT_APPEARANCE;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<StoredAppearance>(readStoredAppearance);

  useEffect(() => {
    const root = document.documentElement;
    if (appearance.theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.colorScheme = 'light';
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    }

    root.dataset.themePreset = appearance.themePreset;
    root.lang = appearance.siteLang;
    root.dataset.siteLang = appearance.siteLang;

    const fontObj = SITE_FONT_OPTIONS.find((f) => f.id === appearance.fontFamilyId) || SITE_FONT_OPTIONS[0];
    root.style.setProperty('--site-font-family', fontObj.cssFamily);
    root.style.setProperty('--ui-font-scale', String(appearance.fontSizeScale));

    try {
      window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
    } catch {
      // ignore storage errors
    }
  }, [appearance]);

  const setTheme = (theme: AppTheme) => setAppearance((prev) => ({ ...prev, theme }));
  const toggleTheme = () =>
    setAppearance((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  const setThemePreset = (themePreset: ThemePresetId) =>
    setAppearance((prev) => ({ ...prev, themePreset }));
  const setFontFamilyId = (fontFamilyId: SiteFontId) =>
    setAppearance((prev) => ({ ...prev, fontFamilyId }));
  const setFontSizeScale = (scale: number) => {
    const clamped = Math.min(1.25, Math.max(0.88, Number(scale.toFixed(2))));
    setAppearance((prev) => ({ ...prev, fontSizeScale: clamped }));
  };
  const setSiteLang = (siteLang: SiteLanguage) =>
    setAppearance((prev) => {
      const currentFont = SITE_FONT_OPTIONS.find((f) => f.id === prev.fontFamilyId);
      let nextFont = prev.fontFamilyId;
      if (siteLang === 'en' && currentFont?.category === 'bangla') {
        nextFont = 'inter';
      } else if (siteLang === 'bn' && currentFont?.category === 'global') {
        nextFont = 'noto-sans-bengali';
      }
      return { ...prev, siteLang, fontFamilyId: nextFont };
    });
  const toggleSiteLang = () =>
    setSiteLang(appearance.siteLang === 'en' ? 'bn' : 'en');
  const resetAppearance = () => setAppearance(DEFAULT_APPEARANCE);

  return (
    <ThemeContext.Provider
      value={{
        ...appearance,
        toggleTheme,
        setTheme,
        setThemePreset,
        setFontFamilyId,
        setFontSizeScale,
        setSiteLang,
        toggleSiteLang,
        resetAppearance,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function useSiteLang() {
  const { siteLang, setSiteLang, toggleSiteLang } = useTheme();
  return {
    siteLang,
    isEn: siteLang === 'en',
    setSiteLang,
    toggleSiteLang,
  };
}
