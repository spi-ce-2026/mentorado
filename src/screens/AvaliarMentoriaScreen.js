import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { parseError } from "@mentorias/auth";
import { Button, Surface, Text, TextInput, useTheme } from "react-native-paper";

import StarRatingInput from "../components/StarRatingInput";
import { mentorshipService } from "../services/mentorshipService";
import { getSemanticColors } from "../theme";
import {
	buildMenteeFeedbackPayload,
	describeFeedbackError,
	isEligibleForRewardVoucher,
	validateMenteeFeedback,
} from "../utils/mentorshipRequest";

export default function AvaliarMentoriaScreen({ route, navigation }) {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);
	const { mentorshipId, expertise = [] } = route.params ?? {};

	const [rating, setRating] = useState(0);
	const [mentorHelpfulness, setMentorHelpfulness] = useState(0);
	const [goalAchievement, setGoalAchievement] = useState(0);
	const [feedback, setFeedback] = useState("");
	const [errors, setErrors] = useState({});
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState(null);
	const [submitted, setSubmitted] = useState(false);
	const [earnedRewardVoucher, setEarnedRewardVoucher] = useState(false);

	const submittingRef = useRef(false);

	const handleSubmit = async () => {
		if (submittingRef.current) {
			return;
		}

		const validationErrors = validateMenteeFeedback({
			rating,
			mentorHelpfulness,
			goalAchievement,
		});
		setErrors(validationErrors);
		if (Object.keys(validationErrors).length > 0) {
			return;
		}

		if (!mentorshipId) {
			setSubmitError("Mentoria não identificada para avaliação.");
			return;
		}

		submittingRef.current = true;
		setSubmitting(true);
		setSubmitError(null);

		try {
			const payload = buildMenteeFeedbackPayload({
				rating,
				feedback,
				mentorHelpfulness,
				goalAchievement,
			});
			await mentorshipService.submitMenteeFeedback(mentorshipId, payload);
			setEarnedRewardVoucher(isEligibleForRewardVoucher({ rating, goalAchievement }));
			setSubmitted(true);
		} catch (error) {
			const parsed = parseError(error);
			setSubmitError(describeFeedbackError(error, parsed.message).message);
		} finally {
			submittingRef.current = false;
			setSubmitting(false);
		}
	};

	if (submitted) {
		return (
			<ScrollView contentContainerStyle={styles.content}>
				<View style={styles.successHero}>
					<View
						importantForAccessibility="no-hide-descendants"
						accessibilityElementsHidden
						style={[styles.iconBadge, { backgroundColor: theme.colors.primaryContainer }]}>
						<MaterialCommunityIcons
							name="check-decagram-outline"
							size={68}
							color={theme.colors.primary}
						/>
					</View>

					<Text variant="headlineSmall" accessibilityRole="header" style={styles.successTitle}>
						Avaliação enviada com sucesso!
					</Text>
					<Text variant="bodyMedium" style={[styles.centeredText, { color: theme.colors.onSurfaceVariant }]}>
						Obrigado pelo seu feedback. Sua mentoria foi marcada como concluída.
					</Text>
				</View>

				{earnedRewardVoucher ? (
					<Surface elevation={1} style={[styles.rewardCard, { backgroundColor: semantic.successBg }]}>
						<View style={styles.rewardHeading}>
							<MaterialCommunityIcons
								name="gift-outline"
								size={24}
								color={semantic.successText}
							/>
							<Text variant="titleMedium" style={{ color: semantic.successText, fontWeight: "700" }}>
								Voucher de recompensa liberado
							</Text>
						</View>
						<Text variant="bodyMedium" style={{ color: semantic.successText }}>
							Como sua avaliação geral e meta atingida foram iguais ou superiores a 4 estrelas, um
							voucher de recompensa foi gerado para você. Confira na aba Início para resgatá-lo.
						</Text>
					</Surface>
				) : null}

				<Button
					mode="contained"
					onPress={() => navigation.navigate("AcompanhamentoMentoria", { refreshAt: Date.now() })}
					style={styles.button}>
					Voltar ao acompanhamento
				</Button>
			</ScrollView>
		);
	}

	return (
		<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
			<View style={styles.heading}>
				<Text variant="headlineSmall" accessibilityRole="header" style={styles.title}>
					Avaliar mentoria
				</Text>
				<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
					{expertise.length > 0
						? `Conte como foi sua sessão sobre ${expertise.join(", ")}.`
						: "Conte como foi a sua sessão de mentoria."}
				</Text>
			</View>

			<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
				<StarRatingInput
					label="Avaliação geral"
					hint="De 1 a 5 estrelas, como você avalia a mentoria?"
					value={rating}
					onChange={nextValue => {
						setRating(nextValue);
						setErrors(current => ({ ...current, rating: undefined }));
					}}
					error={errors.rating}
					disabled={submitting}
				/>
			</Surface>

			<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
				<StarRatingInput
					label="Ajuda do mentor"
					hint="O quanto o mentor ajudou com suas dúvidas e objetivos?"
					value={mentorHelpfulness}
					onChange={nextValue => {
						setMentorHelpfulness(nextValue);
						setErrors(current => ({ ...current, mentorHelpfulness: undefined }));
					}}
					error={errors.mentorHelpfulness}
					disabled={submitting}
				/>
			</Surface>

			<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
				<StarRatingInput
					label="Meta atingida"
					hint="O quanto você sente que atingiu a meta esperada com esta sessão?"
					value={goalAchievement}
					onChange={nextValue => {
						setGoalAchievement(nextValue);
						setErrors(current => ({ ...current, goalAchievement: undefined }));
					}}
					error={errors.goalAchievement}
					disabled={submitting}
				/>
			</Surface>

			<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
				<Text variant="titleSmall" style={styles.sectionTitle}>
					Comentário (opcional)
				</Text>
				<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
					Deixe sugestões ou um agradecimento sobre a sessão.
				</Text>
				<TextInput
					mode="outlined"
					label="Comentário"
					placeholder="Escreva seu comentário sobre a mentoria"
					value={feedback}
					onChangeText={setFeedback}
					multiline
					numberOfLines={4}
					maxLength={1000}
					disabled={submitting}
					accessibilityLabel="Comentário sobre a mentoria"
					style={styles.textInput}
				/>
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
				Enviar avaliação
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
	rewardCard: {
		padding: 20,
		borderRadius: 20,
		gap: 8,
	},
	rewardHeading: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
});
