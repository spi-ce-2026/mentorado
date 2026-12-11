import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { parseError } from "@mentorias/auth";
import { Button, Surface, Text, TextInput, useTheme } from "react-native-paper";

import SelectableChip from "../components/SelectableChip";
import {
	AVAILABLE_TIME_OPTIONS,
	DEFAULT_PREFERRED_LANGUAGE,
	DEFAULT_SESSION_FORMAT,
	PREFERRED_LANGUAGE_OPTIONS,
	SESSION_FORMAT_OPTIONS,
} from "../config/mentorshipOptions";
import { tagService } from "../services/api";
import { fetchCreditSummary } from "../services/creditService";
import { mentorshipService } from "../services/mentorshipService";
import {
	NO_CREDITS_MESSAGE,
	buildPreferences,
	describeSubmitError,
	groupTagsByCategory,
	normalizeTags,
	toggleItem,
	validateMentorshipForm,
} from "../utils/mentorshipRequest";

function FormSection({ title, hint, error, children }) {
	const theme = useTheme();

	return (
		<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
			<Text variant="titleMedium" accessibilityRole="header" style={styles.sectionTitle}>
				{title}
			</Text>
			{hint ? (
				<Text variant="bodySmall" style={[styles.hint, { color: theme.colors.onSurfaceVariant }]}>
					{hint}
				</Text>
			) : null}
			<View style={styles.sectionBody}>{children}</View>
			{error ? (
				<Text
					variant="bodySmall"
					accessibilityRole="alert"
					accessibilityLiveRegion="polite"
					style={[styles.fieldError, { color: theme.colors.error }]}>
					{error}
				</Text>
			) : null}
		</Surface>
	);
}

export default function SolicitarMentoriaScreen({ navigation }) {
	const theme = useTheme();
	const [tags, setTags] = useState([]);
	const [loadingTags, setLoadingTags] = useState(true);
	const [tagsError, setTagsError] = useState(null);
	const [expertise, setExpertise] = useState([]);
	const [availableTimes, setAvailableTimes] = useState([]);
	const [preferredLanguage, setPreferredLanguage] = useState(DEFAULT_PREFERRED_LANGUAGE);
	const [sessionFormat, setSessionFormat] = useState(DEFAULT_SESSION_FORMAT);
	const [errors, setErrors] = useState({});
	const [submitting, setSubmitting] = useState(false);
	const [submitError, setSubmitError] = useState(null);
	const [tagSearch, setTagSearch] = useState("");
	const [expandedCategories, setExpandedCategories] = useState({});
	const [credits, setCredits] = useState(null);
	const [checkingCredits, setCheckingCredits] = useState(true);
	const [creditsError, setCreditsError] = useState(null);
	// Trava síncrona: o estado "submitting" só vale depois do re-render, então dois toques rápidos
	// poderiam disparar duas requisições antes dele.
	const submittingRef = useRef(false);

	const loadCredits = useCallback(async () => {
		setCheckingCredits(true);
		setCreditsError(null);
		try {
			const { credits: available } = await fetchCreditSummary();
			setCredits(available);
			return available;
		} catch (error) {
			setCreditsError(error);
			return null;
		} finally {
			setCheckingCredits(false);
		}
	}, []);

	const loadTags = useCallback(async () => {
		setLoadingTags(true);
		setTagsError(null);
		try {
			const response = await tagService.list();
			setTags(normalizeTags(response.data));
		} catch (error) {
			setTagsError(error);
		} finally {
			setLoadingTags(false);
		}
	}, []);

	useEffect(() => {
		void loadTags();
		void loadCredits();
	}, [loadTags, loadCredits]);

	useEffect(() => {
		if (!navigation?.addListener) {
			return undefined;
		}
		return navigation.addListener("focus", () => {
			void loadCredits();
		});
	}, [navigation, loadCredits]);

	const handleToggleExpertise = name => {
		setExpertise(current => toggleItem(current, name));
		setErrors(current => ({ ...current, expertise: undefined }));
	};

	const handleToggleAvailableTime = value => {
		setAvailableTimes(current => toggleItem(current, value));
	};

	const hasNoCredits = credits === 0;

	const handleSubmit = async ({ skipCreditCheck = false } = {}) => {
		if (submittingRef.current || (!skipCreditCheck && checkingCredits)) {
			return;
		}

		const validationErrors = validateMentorshipForm({ expertise });
		setErrors(validationErrors);
		if (Object.keys(validationErrors).length > 0) {
			return;
		}

		if (!skipCreditCheck && hasNoCredits) {
			setSubmitError({ code: "voucher_required", message: NO_CREDITS_MESSAGE });
			return;
		}

		submittingRef.current = true;
		setSubmitting(true);
		setSubmitError(null);

		try {
			const preferences = buildPreferences({
				expertise,
				availableTimes,
				preferredLanguage,
				sessionFormat,
			});
			const response = await mentorshipService.create(preferences);
			// replace: o formulário sai da pilha, então "voltar" não reenvia a solicitação.
			navigation.replace("AcompanhamentoMentoria", {
				status: response.data?.status ?? null,
				expertise: [...expertise],
			});
		} catch (error) {
			const described = describeSubmitError(error, parseError(error).message);
			if (described.code === "voucher_required") {
				setCredits(0);
			}
			setSubmitError(described);
		} finally {
			submittingRef.current = false;
			setSubmitting(false);
		}
	};

	const handleRetryWithCredits = async () => {
		const available = await loadCredits();
		if (available === 0) {
			setSubmitError({ code: "voucher_required", message: NO_CREDITS_MESSAGE });
			return;
		}
		setSubmitError(null);
		await handleSubmit({ skipCreditCheck: available !== 0 });
	};

	const allGroups = groupTagsByCategory(tags);
	const normalizedSearch = tagSearch.trim().toLowerCase();
	const groups = normalizedSearch
		? allGroups
				.map(group => ({
					...group,
					items: group.items.filter(
						tag =>
							tag.name.toLowerCase().includes(normalizedSearch) ||
							group.category.toLowerCase().includes(normalizedSearch)
					),
				}))
				.filter(group => group.items.length > 0)
		: allGroups;
	const shouldCollapseByDefault = tags.length > 12;
	const expertiseCount = expertise.length;
	const isVoucherRequired = submitError?.code === "voucher_required";
	const showVoucherCard = isVoucherRequired || hasNoCredits;

	const handleToggleCategory = category => {
		setExpandedCategories(current => ({
			...current,
			[category]: !current[category],
		}));
	};

	return (
		<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
			<View style={styles.heading}>
				<Text variant="headlineSmall" accessibilityRole="header" style={styles.title}>
					Solicitar mentoria
				</Text>
				<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
					Escolha as áreas em que você quer orientação. Você pode marcar mais de uma. Suas escolhas são mantidas se algo der errado.
				</Text>
			</View>

			{checkingCredits ? (
				<Surface elevation={1} style={[styles.creditCard, { backgroundColor: theme.colors.surface }]}>
					<ActivityIndicator color={theme.colors.primary} accessibilityLabel="Verificando seus créditos" />
					<Text variant="bodyMedium">Verificando seus créditos...</Text>
				</Surface>
			) : creditsError ? (
				<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
					<Text variant="bodyMedium" style={{ color: theme.colors.error }}>
						Não foi possível verificar seus créditos.
					</Text>
					<Button mode="outlined" onPress={loadCredits} style={styles.secondaryButton}>
						Tentar novamente
					</Button>
				</Surface>
			) : credits > 0 ? (
				<Surface
					elevation={1}
					style={[styles.creditCard, { backgroundColor: theme.colors.primaryContainer }]}>
					<MaterialCommunityIcons
						name="ticket-confirmation-outline"
						size={22}
						color={theme.colors.onPrimaryContainer}
					/>
					<Text variant="bodyMedium" style={{ color: theme.colors.onPrimaryContainer, fontWeight: "600" }}>
						Você tem {credits} {credits === 1 ? "crédito disponível" : "créditos disponíveis"}.
					</Text>
				</Surface>
			) : null}

			{showVoucherCard ? (
				<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.errorContainer }]}>
					<View style={styles.voucherHeading}>
						<MaterialCommunityIcons name="ticket-confirmation-outline" size={26} color={theme.colors.onErrorContainer} />
						<Text variant="titleMedium" style={{ color: theme.colors.onErrorContainer }}>
							Voucher necessário
						</Text>
					</View>
					<Text variant="bodyMedium" accessibilityLiveRegion="polite" style={{ color: theme.colors.onErrorContainer, marginTop: 8 }}>
						{submitError?.message ?? NO_CREDITS_MESSAGE} Resgate seu código na aba Início e volte aqui: suas escolhas continuam preenchidas.
					</Text>
					<Button
						mode="contained"
						onPress={() => navigation.navigate("Inicio")}
						style={styles.actionButton}>
						Resgatar voucher
					</Button>
					<Button
						mode="outlined"
						onPress={() => void handleRetryWithCredits()}
						disabled={submitting || checkingCredits}
						style={styles.secondaryButton}>
						Já resgatei, enviar novamente
					</Button>
				</Surface>
			) : null}

			<FormSection
				title="Áreas de especialidade"
				hint={
					expertiseCount > 0
						? `${expertiseCount} ${expertiseCount === 1 ? "área selecionada" : "áreas selecionadas"}`
						: "Obrigatório: escolha ao menos uma área."
				}
				error={errors.expertise}>
				{loadingTags ? (
					<View style={styles.inlineState}>
						<ActivityIndicator color={theme.colors.primary} accessibilityLabel="Carregando áreas" />
						<Text variant="bodyMedium">Carregando áreas...</Text>
					</View>
				) : tagsError ? (
					<View style={styles.inlineState}>
						<Text variant="bodyMedium" style={{ color: theme.colors.error }}>
							{parseError(tagsError).message}
						</Text>
						<Button mode="outlined" onPress={loadTags}>
							Tentar novamente
						</Button>
					</View>
				) : allGroups.length === 0 ? (
					<View style={styles.inlineState}>
						<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
							Nenhuma área está disponível no momento.
						</Text>
						<Button mode="outlined" onPress={loadTags}>
							Atualizar lista
						</Button>
					</View>
				) : (
					<View style={styles.tagsContainer}>
						{shouldCollapseByDefault ? (
							<TextInput
								mode="outlined"
								dense
								placeholder="Buscar área ou tecnologia..."
								value={tagSearch}
								onChangeText={setTagSearch}
								left={<TextInput.Icon icon="magnify" />}
								right={
									tagSearch ? (
										<TextInput.Icon icon="close" onPress={() => setTagSearch("")} />
									) : null
								}
								style={styles.searchInput}
							/>
						) : null}

						{groups.length === 0 ? (
							<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
								Nenhuma área encontrada para &ldquo;{tagSearch.trim()}&rdquo;.
							</Text>
						) : (
							groups.map(group => {
								const isExpanded =
									!shouldCollapseByDefault ||
									Boolean(normalizedSearch) ||
									Boolean(expandedCategories[group.category]);
								const selectedInGroup = group.items.filter(t => expertise.includes(t.name)).length;

								return (
									<View
										key={group.category}
										style={[
											styles.group,
											shouldCollapseByDefault && [
												styles.accordionGroup,
												{ borderColor: theme.colors.outlineVariant },
											],
										]}>
										{shouldCollapseByDefault ? (
											<Pressable
												onPress={() => handleToggleCategory(group.category)}
												accessibilityRole="button"
												accessibilityState={{ expanded: isExpanded }}
												style={styles.accordionHeader}>
												<View style={styles.accordionTitleWrap}>
													<Text
														variant="titleSmall"
														accessibilityRole="header"
														style={{ color: theme.colors.onSurface, fontWeight: "600" }}>
														{group.category}
													</Text>
													<Text
														variant="bodySmall"
														style={{ color: theme.colors.onSurfaceVariant }}>
														{group.items.length} áreas
														{selectedInGroup > 0
															? ` · ${selectedInGroup} ${selectedInGroup === 1 ? "marcada" : "marcadas"}`
															: ""}
													</Text>
												</View>
												<MaterialCommunityIcons
													name={isExpanded ? "chevron-up" : "chevron-down"}
													size={22}
													color={theme.colors.onSurfaceVariant}
												/>
											</Pressable>
										) : (
											<Text
												variant="labelLarge"
												accessibilityRole="header"
												style={{ color: theme.colors.onSurfaceVariant }}>
												{group.category}
											</Text>
										)}

										{isExpanded ? (
											<View
												style={[
													styles.chipWrap,
													shouldCollapseByDefault && styles.accordionBody,
												]}>
												{group.items.map(tag => (
													<SelectableChip
														key={tag.name}
														label={tag.name}
														selected={expertise.includes(tag.name)}
														onPress={() => handleToggleExpertise(tag.name)}
														disabled={submitting}
													/>
												))}
											</View>
										) : null}
									</View>
								);
							})
						)}
					</View>
				)}
			</FormSection>

			<FormSection
				title="Idioma"
				hint="Idioma preferido para a mentoria.">
				<View style={styles.chipWrap}>
					{PREFERRED_LANGUAGE_OPTIONS.map(option => (
						<SelectableChip
							key={option.value}
							role="radio"
							label={option.label}
							selected={preferredLanguage === option.value}
							onPress={() => setPreferredLanguage(option.value)}
								disabled={submitting}
						/>
					))}
				</View>
			</FormSection>

			<FormSection title="Formato" hint="Como a mentoria acontece.">
				<View style={styles.chipWrap}>
					{SESSION_FORMAT_OPTIONS.map(option => (
						<SelectableChip
							key={option.value}
							role="radio"
							label={option.label}
							selected={sessionFormat === option.value}
							onPress={() => setSessionFormat(option.value)}
								disabled={submitting}
						/>
					))}
				</View>
			</FormSection>

			<FormSection title="Disponibilidade" hint="Opcional.">
				{AVAILABLE_TIME_OPTIONS.length === 0 ? (
					<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
						As opções de disponibilidade ainda não foram definidas. Por enquanto, nenhum horário será enviado.
					</Text>
				) : (
					<View style={styles.chipWrap}>
						{AVAILABLE_TIME_OPTIONS.map(option => (
							<SelectableChip
								key={option.value}
								label={option.label}
								selected={availableTimes.includes(option.value)}
								onPress={() => handleToggleAvailableTime(option.value)}
									disabled={submitting}
							/>
						))}
					</View>
				)}
			</FormSection>

			{submitError && !showVoucherCard ? (
				<Text
					variant="bodyMedium"
					accessibilityRole="alert"
					accessibilityLiveRegion="polite"
					style={[styles.submitError, { color: theme.colors.error }]}>
					{submitError.message}
				</Text>
			) : null}

			<Button
				mode="contained"
				onPress={() => void handleSubmit()}
				loading={submitting}
				disabled={submitting || checkingCredits || hasNoCredits}
				accessibilityHint="Envia a solicitação de mentoria com as preferências escolhidas"
				style={styles.submitButton}>
				Solicitar mentoria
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
		gap: 8,
	},
	creditCard: {
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderRadius: 16,
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	sectionTitle: {
		fontWeight: "700",
	},
	hint: {
		marginBottom: 4,
	},
	sectionBody: {
		gap: 12,
	},
	fieldError: {
		marginTop: 4,
	},
	inlineState: {
		gap: 12,
		alignItems: "flex-start",
	},
	group: {
		gap: 8,
	},
	tagsContainer: {
		gap: 10,
	},
	searchInput: {
		backgroundColor: "transparent",
	},
	accordionGroup: {
		borderWidth: 1,
		borderRadius: 14,
		overflow: "hidden",
		gap: 0,
	},
	accordionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		gap: 8,
	},
	accordionTitleWrap: {
		flex: 1,
		gap: 2,
	},
	accordionBody: {
		paddingHorizontal: 14,
		paddingBottom: 14,
	},
	chipWrap: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
	},
	voucherHeading: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	actionButton: {
		marginTop: 12,
		borderRadius: 12,
	},
	secondaryButton: {
		marginTop: 4,
		borderRadius: 12,
	},
	submitError: {
		textAlign: "center",
	},
	submitButton: {
		borderRadius: 12,
		marginTop: 4,
	},
});
