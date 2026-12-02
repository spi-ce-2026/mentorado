import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkTheme as NavDarkTheme, DefaultTheme as NavLightTheme } from "@react-navigation/native";
import { adaptNavigationTheme } from "react-native-paper";

import { darkTheme, lightTheme } from "../theme";

const STORAGE_KEY = "@mentorado/theme_mode";

const { LightTheme: adaptedLightNav, DarkTheme: adaptedDarkNav } = adaptNavigationTheme({
	reactNavigationLight: NavLightTheme,
	reactNavigationDark: NavDarkTheme,
	materialLight: lightTheme,
	materialDark: darkTheme,
});

const ThemeContext = createContext({
	mode: "light",
	isDark: false,
	paperTheme: lightTheme,
	navigationTheme: adaptedLightNav,
	toggleTheme: () => {},
	setMode: () => {},
});

export function ThemeProvider({ children }) {
	const [mode, setModeState] = useState("light");

	useEffect(() => {
		let mounted = true;
		AsyncStorage.getItem(STORAGE_KEY)
			.then(saved => {
				if (mounted && (saved === "light" || saved === "dark")) {
					setModeState(saved);
				}
			})
			.catch(() => {});

		return () => {
			mounted = false;
		};
	}, []);

	const setMode = useCallback(nextMode => {
		const normalized = nextMode === "dark" ? "dark" : "light";
		setModeState(normalized);
		void AsyncStorage.setItem(STORAGE_KEY, normalized).catch(() => {});
	}, []);

	const toggleTheme = useCallback(() => {
		setModeState(current => {
			const next = current === "dark" ? "light" : "dark";
			void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
			return next;
		});
	}, []);

	const value = useMemo(() => {
		const isDark = mode === "dark";
		return {
			mode,
			isDark,
			paperTheme: isDark ? darkTheme : lightTheme,
			navigationTheme: isDark ? adaptedDarkNav : adaptedLightNav,
			toggleTheme,
			setMode,
		};
	}, [mode, setMode, toggleTheme]);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
	return useContext(ThemeContext);
}
