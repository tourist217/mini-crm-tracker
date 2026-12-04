"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { THEME_PRESETS } from "@/lib/constants";
import type { ColorMode, CustomThemeConfig, ThemePresetId } from "@/lib/types";

const DEFAULT_CONFIG: CustomThemeConfig = {
  preset: "corporate",
  colorMode: "system",
  accentColor: "#4f46e5",
  radiusStyle: "balanced",
  fontStyle: "sans",
};

interface ThemeContextValue {
  config: CustomThemeConfig;
  setColorMode: (mode: ColorMode) => void;
  toggleLightDark: () => void;
  applyPreset: (preset: ThemePresetId) => void;
  updateCustomTheme: (partial: Partial<CustomThemeConfig>) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyConfigToDom(cfg: CustomThemeConfig) {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const metaContent = cfg.colorMode === "system" ? "light dark" : cfg.colorMode;
  if (meta) {
    meta.setAttribute("content", metaContent);
  }

  root.setAttribute("data-theme-preset", cfg.preset);
  root.setAttribute("data-radius", cfg.radiusStyle);
  root.setAttribute("data-font", cfg.fontStyle);

  if (cfg.preset === "custom") {
    root.style.setProperty("--accent", cfg.accentColor);
    root.style.setProperty("--accent-hover", cfg.accentColor);
  } else {
    root.style.removeProperty("--accent");
    root.style.removeProperty("--accent-hover");
  }

  try {
    if (cfg.colorMode === "system") {
      localStorage.removeItem("color-scheme");
    } else {
      localStorage.setItem("color-scheme", cfg.colorMode);
    }
    localStorage.setItem("crm-theme-config", JSON.stringify(cfg));
  } catch {
    // ignore storage quota / privacy errors
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<CustomThemeConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("crm-theme-config");
      const savedMode = localStorage.getItem("color-scheme") as ColorMode | null;
      if (saved) {
        const parsed = JSON.parse(saved) as CustomThemeConfig;
        const merged: CustomThemeConfig = {
          ...DEFAULT_CONFIG,
          ...parsed,
          colorMode: savedMode ?? parsed.colorMode ?? "system",
        };
        setConfig(merged);
        applyConfigToDom(merged);
      } else if (savedMode) {
        const merged = { ...DEFAULT_CONFIG, colorMode: savedMode };
        setConfig(merged);
        applyConfigToDom(merged);
      }
    } catch {
      // ignore
    }
  }, []);

  const setColorMode = (colorMode: ColorMode) => {
    setConfig((prev) => {
      const next = { ...prev, colorMode };
      applyConfigToDom(next);
      return next;
    });
  };

  const toggleLightDark = () => {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const currentlyDark =
      config.colorMode === "dark" || (config.colorMode === "system" && systemDark);
    const target: ColorMode = currentlyDark ? "light" : "dark";
    const matchesSystem = (target === "dark") === systemDark;
    setColorMode(matchesSystem ? "system" : target);
  };

  const applyPreset = (presetId: ThemePresetId) => {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    setConfig((prev) => {
      const next: CustomThemeConfig = {
        ...prev,
        preset: presetId,
        accentColor: found ? found.accent : prev.accentColor,
        radiusStyle: found ? found.radiusStyle : prev.radiusStyle,
        fontStyle: found ? found.fontStyle : prev.fontStyle,
      };
      applyConfigToDom(next);
      return next;
    });
  };

  const updateCustomTheme = (partial: Partial<CustomThemeConfig>) => {
    setConfig((prev) => {
      const next: CustomThemeConfig = {
        ...prev,
        ...partial,
      };
      applyConfigToDom(next);
      return next;
    });
  };

  return (
    <ThemeContext.Provider
      value={{
        config,
        setColorMode,
        toggleLightDark,
        applyPreset,
        updateCustomTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
