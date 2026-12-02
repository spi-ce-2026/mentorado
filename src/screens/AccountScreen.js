import { ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Avatar, Button, Surface, Switch, Text, useTheme } from "react-native-paper";
import { useAuth } from "@mentorias/auth";

import { useAppTheme } from "../context/ThemeContext";
import { getSemanticColors } from "../theme";

export default function AccountScreen() {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);
	const { isDark, toggleTheme } = useAppTheme();
	const { user, logout } = useAuth();
	const initial = user?.name?.charAt(0)?.toUpperCase() || "?";

	return (
		<ScrollView
			style={{ backgroundColor: theme.colors.background }}
			contentContainerStyle={styles.content}>
			<Surface elevation={2} style={[styles.heroCard, { backgroundColor: semantic.headerBg }]}>
				{user?.picture ? (
					<Avatar.Image size={84} source={{ uri: user.picture }} />
				) : (
					<Avatar.Text
						size={84}
						label={initial}
						style={{ backgroundColor: theme.colors.primaryContainer }}
						labelStyle={{ color: theme.colors.onPrimaryContainer, fontWeight: "700" }}
					/>
				)}
				<Text variant="titleLarge" style={[styles.name, { color: semantic.headerTint }]}>
					{user?.name}
				</Text>
				<Text variant="bodyMedium" style={{ color: semantic.headerTint, opacity: 0.88 }}>
					{user?.email}
				</Text>
				<View style={[styles.roleBadge, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
					<Text variant="labelMedium" style={{ color: semantic.headerTint, fontWeight: "600" }}>
						Papéis: {user?.role}
					</Text>
				</View>
			</Surface>

			<Surface
				elevation={1}
				style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: semantic.cardBorder }]}>
				<View style={styles.preferenceRow}>
					<View style={styles.preferenceLeft}>
						<MaterialCommunityIcons
							name={isDark ? "weather-night" : "weather-sunny"}
							size={24}
							color={theme.colors.primary}
						/>
						<View style={styles.preferenceText}>
							<Text variant="titleSmall" style={styles.preferenceTitle}>
								Modo escuro
							</Text>
							<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
								{isDark ? "Tema escuro ativado" : "Tema claro ativado"}
							</Text>
						</View>
					</View>
					<Switch
						value={isDark}
						onValueChange={toggleTheme}
						accessibilityLabel="Alternar modo escuro"
					/>
				</View>
			</Surface>

			<Button
				mode="outlined"
				icon="logout"
				onPress={logout}
				style={[styles.logoutButton, { borderColor: semantic.cardBorder }]}>
				Sair
			</Button>
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	content: {
		padding: 20,
		paddingBottom: 32,
		gap: 16,
	},
	heroCard: {
		alignItems: "center",
		paddingVertical: 28,
		paddingHorizontal: 20,
		borderRadius: 24,
	},
	name: {
		marginTop: 14,
		fontWeight: "700",
		textAlign: "center",
	},
	roleBadge: {
		marginTop: 12,
		paddingHorizontal: 14,
		paddingVertical: 6,
		borderRadius: 16,
	},
	card: {
		padding: 18,
		borderRadius: 20,
		borderWidth: 1,
	},
	preferenceRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	preferenceLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flex: 1,
	},
	preferenceText: {
		flex: 1,
		gap: 2,
	},
	preferenceTitle: {
		fontWeight: "600",
	},
	logoutButton: {
		borderRadius: 14,
		marginTop: 4,
	},
});
