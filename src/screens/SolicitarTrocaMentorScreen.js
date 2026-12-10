import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { parseError } from "@mentorias/auth";
import { Button, Surface, Text, TextInput, useTheme } from "react-native-paper";

import { mentorshipService } from "../services/mentorshipService";
import { getSemanticColors } from "../theme";
import {
	CHANGE_REASON_MIN_LENGTH,
	describeMentorChangeError,
	validateMentorChangeReason,
} from "../utils/mentorshipRequest";

export default function SolicitarTrocaMentorScreen({ route, navigation }) {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);
	const { mentorshipId, expertise = [] } = route.params ?? {};

	const [reason, setReason] = useState("");
	const [errors, setErrors] = useState({});
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState(null);
	const [submitted, setSubmitted] = useState(false);

	const submittingRef = useRef(false);
	const trimmedLength = reason.trim().length;

	const handleSubmit = async () => {
		if (submittingRef.current) {
			return;
		}

		const validationErrors = validateMentorChangeReason(reason);
		setErrors(validationErrors);
		if (Object.keys(validationErrors).length > 0) {
			return;
		}

		if (!mentorshipId) {
			setSubmitError("Mentoria não identificada para a troca de mentor.");
			return;
		}

		submittingRef.current = true;
		setSubmitting(true);
		setSubmitError(null);

		try {
			await mentorshipService.requestMentorChange(mentorshipId, reason.trim());
			setSubmitted(true);
		} catch (error) {
			const parsed = parseError(error);
			setSubmitError(describeMentorChangeError(error, parsed.message).message);
		} finally {
			submittingRef.current = false;
			setSubmitting(false);
		}
	};

	if (!mentorshipId) {
		return (
			<ScrollView contentContainerStyle={styles.content}>
				<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
					<Text
						variant="bodyMedium"
						accessibilityRole="alert"
						style={{ color: theme.colors.error }}>
						Mentoria não identificada para a troca de mentor.
					</Text>
					<Button mode="outlined" onPress={() => navigation.goBack()} style={styles.button}>
						Voltar
					</Button>
				</Surface>
			</ScrollView>
		);
	}

	if (submitted) {
		return (
			<ScrollView contentContainerStyle={styles.content}>
				<View style={styles.successHero}>
					<View
						importantForAccessibility="no-hide-descendants"
						accessibilityElementsHidden
						style={[styles.iconBadge, { backgroundColor: theme.colors.primaryContainer }]}>
						<MaterialCommunityIcons
							name="account-switch-outline"
							size={68}
							color={theme.colors.primary}
						/>
					</View>

					<Text variant="headlineSmall" accessibilityRole="header" style={styles.successTitle}>
						Solicitação enviada!
					</Text>
					<Text
						variant="bodyMedium"
						style={[styles.centeredText, { color: theme.colors.onSurfaceVariant }]}>
						Sua solicitação de troca será analisada por um administrador. Você pode acompanhar o
						status em Minhas mentorias.
					</Text>
				</View>

				<Button
					mode="contained"
					onPress={() => navigation.navigate("AcompanhamentoMentoria", { refreshAt: Date.now() })}
					style={styles.button}>
					Voltar para minhas mentorias
				</Button>
			</ScrollView>
		);
	}

	return (
		<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
			<View style={styles.heading}>
				<Text variant="headlineSmall" accessibilityRole="header" style={styles.title}>
					Pedir troca de mentor
				</Text>
				<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
					{expertise.length > 0
						? `Mentoria de ${expertise.join(", ")}.`
						: "Informe o motivo para solicitarmos outro mentor."}
				</Text>
			</View>

			<Surface elevation={1} style={[styles.warningCard, { backgroundColor: semantic.warningBg }]}>
				<View style={styles.warningHeading}>
					<MaterialCommunityIcons name="alert-outline" size={22} color={semantic.warningText} />
					<Text variant="titleSmall" style={[styles.sectionTitle, { color: semantic.warningText }]}>
						Antes de solicitar
					</Text>
				</View>
				<Text variant="bodySmall" style={{ color: semantic.warningText }}>
					Use esta opção somente em caso de conflito de interesse.
				</Text>
				<Text variant="bodySmall" style={{ color: semantic.warningText }}>
					Sua solicitação precisa ser justificada e será analisada por um administrador.
				</Text>
			</Surface>

			<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
				<Text variant="titleSmall" style={styles.sectionTitle}>
					Justificativa
				</Text>
				<TextInput
					mode="outlined"
					label="Justificativa"
					placeholder="Descreva o motivo da solicitação de troca"
					value={reason}
					onChangeText={text => {
						setReason(text);
						setErrors(current => ({ ...current, reason: undefined }));
					}}
					multiline
					numberOfLines={5}
					maxLength={500}
					disabled={submitting}
					error={Boolean(errors.reason)}
					accessibilityLabel="Justificativa da troca de mentor"
					style={styles.textInput}
				/>
				<Text
					variant="bodySmall"
					style={{
						color:
							trimmedLength >= CHANGE_REASON_MIN_LENGTH
								? semantic.successText
								: theme.colors.onSurfaceVariant,
					}}>
					{trimmedLength}/{CHANGE_REASON_MIN_LENGTH} caracteres mínimos
				</Text>
				{errors.reason ? (
					<Text
						variant="bodySmall"
						accessibilityRole="alert"
						accessibilityLiveRegion="polite"
						style={{ color: theme.colors.error }}>
						{errors.reason}
					</Text>
				) : null}
			</Surface>

			{submitError ? (
				<Text
					variant="bodyMedium"
					accessibilityRole="alert"
					accessibilityLiveRegion="polite"
					style={[styles.submitError, { color: theme.colors.error }]}>
					{submitError}
				</Text>
			) : null}

			<Button
				mode="contained"
				onPress={handleSubmit}
				loading={submitting}
				disabled={submitting}
				style={styles.button}>
				Enviar solicitação
			</Button>

			<Button
				mode="text"
				onPress={() => navigation.goBack()}
				disabled={submitting}
				style={styles.secondaryButton}>
				Cancelar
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
	heading: {
		gap: 6,
	},
	title: {
		fontWeight: "700",
	},
	warningCard: {
		padding: 18,
		borderRadius: 20,
		gap: 8,
	},
	warningHeading: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	card: {
		padding: 20,
		borderRadius: 20,
		borderWidth: 1,
		borderColor: "rgba(148, 163, 184, 0.25)",
		gap: 10,
	},
	sectionTitle: {
		fontWeight: "700",
	},
	textInput: {
		backgroundColor: "transparent",
		marginTop: 4,
	},
	submitError: {
		textAlign: "center",
	},
	button: {
		borderRadius: 12,
		marginTop: 4,
	},
	secondaryButton: {
		borderRadius: 12,
	},
	successHero: {
		alignItems: "center",
		gap: 12,
		paddingVertical: 20,
	},
	iconBadge: {
		width: 132,
		height: 132,
		borderRadius: 66,
		alignItems: "center",
		justifyContent: "center",
	},
	successTitle: {
		fontWeight: "700",
		textAlign: "center",
	},
	centeredText: {
		textAlign: "center",
		paddingHorizontal: 8,
	},
});
