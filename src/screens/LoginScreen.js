import { StyleSheet, View } from "react-native";
import { Button, Surface, Text, useTheme } from "react-native-paper";
import { useAuth } from "@mentorias/auth";

import { APP_NAME, getSemanticColors } from "../theme";

export default function LoginScreen() {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);
	const { login, loading } = useAuth();

	return (
		<View style={[styles.container, { backgroundColor: theme.colors.background }]}>
			<Surface
				elevation={2}
				style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: semantic.cardBorder }]}>
				<View style={[styles.logoBadge, { backgroundColor: semantic.headerBg }]}>
					<Text variant="headlineMedium" style={[styles.logoText, { color: semantic.headerTint }]}>
						UM
					</Text>
				</View>
				<Text variant="headlineMedium" style={styles.title}>
					UberHub Mentorias
				</Text>
				<Text variant="titleMedium" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
					{APP_NAME}
				</Text>
				<Button
					mode="contained"
					onPress={login}
					loading={loading}
					disabled={loading}
					style={styles.loginButton}>
					Entrar com Google
				</Button>
			</Surface>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	card: {
		width: "100%",
		maxWidth: 380,
		alignItems: "center",
		paddingVertical: 36,
		paddingHorizontal: 24,
		borderRadius: 24,
		borderWidth: 1,
	},
	logoBadge: {
		width: 84,
		height: 84,
		borderRadius: 42,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 20,
	},
	logoText: {
		fontWeight: "700",
		letterSpacing: 1,
	},
	title: {
		fontWeight: "700",
		textAlign: "center",
	},
	subtitle: {
		marginTop: 6,
		marginBottom: 28,
		textAlign: "center",
	},
	loginButton: {
		width: "100%",
		borderRadius: 14,
	},
});
