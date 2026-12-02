import { MD3DarkTheme, MD3LightTheme } from "react-native-paper";

export const APP_NAME = "App do mentorado";

const LIGHT_CUSTOM = {
	headerBg: "#1D4ED8",
	headerTint: "#FFFFFF",
	heroAccent: "#6D28D9",
	cardBorder: "#E2E8F0",
	successBg: "#DCFCE7",
	successText: "#166534",
	warningBg: "#FEF3C7",
	warningText: "#92400E",
	infoBg: "#DBEAFE",
	infoText: "#1E40AF",
	starActive: "#F59E0B",
};

const DARK_CUSTOM = {
	headerBg: "#0F172A",
	headerTint: "#F8FAFC",
	heroAccent: "#7C3AED",
	cardBorder: "#334155",
	successBg: "#14532D",
	successText: "#BBF7D0",
	warningBg: "#451A03",
	warningText: "#FDE68A",
	infoBg: "#1E3A8A",
	infoText: "#BFDBFE",
	starActive: "#FBBF24",
};

export const lightTheme = {
	...MD3LightTheme,
	dark: false,
	colors: {
		...MD3LightTheme.colors,
		primary: "#2563EB",
		onPrimary: "#FFFFFF",
		primaryContainer: "#DBEAFE",
		onPrimaryContainer: "#1E3A8A",
		secondary: "#7C3AED",
		onSecondary: "#FFFFFF",
		secondaryContainer: "#EDE9FE",
		onSecondaryContainer: "#4C1D95",
		background: "#F8FAFC",
		surface: "#FFFFFF",
		surfaceVariant: "#F1F5F9",
		onSurface: "#0F172A",
		onSurfaceVariant: "#475569",
		outline: "#CBD5E1",
		outlineVariant: "#E2E8F0",
		error: "#DC2626",
		errorContainer: "#FEE2E2",
		onErrorContainer: "#991B1B",
	},
	custom: LIGHT_CUSTOM,
};

export const darkTheme = {
	...MD3DarkTheme,
	dark: true,
	colors: {
		...MD3DarkTheme.colors,
		primary: "#60A5FA",
		onPrimary: "#0B1120",
		primaryContainer: "#1E3A8A",
		onPrimaryContainer: "#DBEAFE",
		secondary: "#A78BFA",
		onSecondary: "#0B1120",
		secondaryContainer: "#2E1065",
		onSecondaryContainer: "#EDE9FE",
		background: "#0B1120",
		surface: "#1E293B",
		surfaceVariant: "#0F172A",
		onSurface: "#F8FAFC",
		onSurfaceVariant: "#94A3B8",
		outline: "#475569",
		outlineVariant: "#334155",
		error: "#F87171",
		errorContainer: "#7F1D1D",
		onErrorContainer: "#FEE2E2",
	},
	custom: DARK_CUSTOM,
};

// Mantém compatibilidade com importações diretas do tema padrão.
export const theme = lightTheme;

/** Retorna tokens semânticos com fallback seguro (inclusive em testes isolados). */
export function getSemanticColors(paperTheme) {
	if (paperTheme?.custom) {
		return paperTheme.custom;
	}
	return paperTheme?.dark ? DARK_CUSTOM : LIGHT_CUSTOM;
}
