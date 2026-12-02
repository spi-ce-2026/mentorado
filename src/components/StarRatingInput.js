import { Pressable, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Text, useTheme } from "react-native-paper";

import { getSemanticColors } from "../theme";

const STARS = [1, 2, 3, 4, 5];

/**
 * Seletor acessível de 1 a 5 estrelas para avaliação (UC08 / RN43).
 */
export default function StarRatingInput({ label, hint, value = 0, onChange, error, disabled = false }) {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);

	return (
		<View style={styles.container}>
			<Text variant="titleSmall" style={styles.label}>
				{label}
			</Text>
			{hint ? (
				<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
					{hint}
				</Text>
			) : null}

			<View style={styles.starsRow} accessibilityRole="radiogroup" accessibilityLabel={label}>
				{STARS.map(star => {
					const filled = star <= value;
					const starLabel = `${label}: ${star} ${star === 1 ? "estrela" : "estrelas"}`;

					return (
						<Pressable
							key={star}
							disabled={disabled}
							onPress={() => onChange(star)}
							accessibilityRole="radio"
							accessibilityLabel={starLabel}
							accessibilityState={{ checked: value === star, disabled }}
							hitSlop={6}
							style={styles.starButton}>
							<MaterialCommunityIcons
								name={filled ? "star" : "star-outline"}
								size={36}
								color={filled ? semantic.starActive : theme.colors.outline}
							/>
						</Pressable>
					);
				})}
			</View>

			{value > 0 ? (
				<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
					Nota selecionada: {value} de 5
				</Text>
			) : null}

			{error ? (
				<Text
					variant="bodySmall"
					accessibilityRole="alert"
					accessibilityLiveRegion="polite"
					style={{ color: theme.colors.error }}>
					{error}
				</Text>
			) : null}
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		gap: 6,
	},
	label: {
		fontWeight: "700",
	},
	starsRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingVertical: 4,
	},
	starButton: {
		minWidth: 44,
		minHeight: 44,
		alignItems: "center",
		justifyContent: "center",
	},
});
