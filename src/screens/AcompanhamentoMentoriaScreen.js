import { useCallback, useEffect, useState } from "react";
import {
	ActivityIndicator,
	Linking,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { parseError } from "@mentorias/auth";
import { Button, Chip, Surface, Text, useTheme } from "react-native-paper";

import SelectableChip from "../components/SelectableChip";
import { mentorProfileService } from "../services/mentorProfileService";
import { mentorshipService } from "../services/mentorshipService";
import { getSemanticColors } from "../theme";
import {
	canConfirmSchedule,
	canEvaluateMentorship,
	canRequestMentorChange,
	describeScheduleConfirmError,
	filterMentorshipsByGroup,
	formatConfirmationStatusLabel,
	formatMentorshipStatusLabel,
	formatScheduledDateTime,
	formatSessionFormatLabel,
	getMentorshipStatusInfo,
	isMentorshipCompleted,
	isSafeExternalUrl,
	normalizeMentorProfile,
	normalizeMentorships,
} from "../utils/mentorshipRequest";

function getStatusAccentColor(status, theme, semantic) {
	const normalized = typeof status === "string" ? status.trim().toLowerCase() : "";
	if (normalized === "completed") {
		return semantic.successText;
	}
	if (normalized === "in_progress" || normalized === "pending_match") {
		return semantic.warningText;
	}
	if (normalized === "change_requested") {
		return semantic.infoText;
	}
	return theme.colors.primary;
}

export default function AcompanhamentoMentoriaScreen({ route, navigation }) {
	const theme = useTheme();
	const semantic = getSemanticColors(theme);
	const { status, expertise = [], refreshAt } = route.params ?? {};
	const hasStatusHero = status !== undefined;
	const info = getMentorshipStatusInfo(status);

	const [mentorships, setMentorships] = useState([]);
	const [loadingList, setLoadingList] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [listError, setListError] = useState(null);

	const [expandedKey, setExpandedKey] = useState(null);
	const [profilesByMentorId, setProfilesByMentorId] = useState({});
	const [loadingMentorId, setLoadingMentorId] = useState(null);
	const [profileErrorsByMentorId, setProfileErrorsByMentorId] = useState({});
	const [linkError, setLinkError] = useState(null);

	const [confirmingKey, setConfirmingKey] = useState(null);
	const [scheduleFeedbackByKey, setScheduleFeedbackByKey] = useState({});
	const [scheduleErrorByKey, setScheduleErrorByKey] = useState({});
	const [selectedFilter, setSelectedFilter] = useState("all");

	const loadMentorships = useCallback(async ({ refresh = false } = {}) => {
		if (refresh) {
			setRefreshing(true);
		} else {
			setLoadingList(true);
		}
		setListError(null);

		try {
			const response = await mentorshipService.listMine();
			setMentorships(normalizeMentorships(response.data));
		} catch (error) {
			setListError(error);
		} finally {
			setLoadingList(false);
			setRefreshing(false);
		}
	}, []);

	useEffect(() => {
		void loadMentorships();
	}, [loadMentorships, refreshAt]);

	const fetchMentorProfile = useCallback(
		async (mentorId, { force = false } = {}) => {
			if (!mentorId) {
				return;
			}
			if (!force && profilesByMentorId[mentorId]) {
				return;
			}

			setLoadingMentorId(mentorId);
			setProfileErrorsByMentorId(prev => ({ ...prev, [mentorId]: null }));

			try {
				const response = await mentorProfileService.getByMentorId(mentorId);
				const normalized = normalizeMentorProfile(response.data);
				setProfilesByMentorId(prev => ({ ...prev, [mentorId]: normalized }));
			} catch (error) {
				setProfileErrorsByMentorId(prev => ({ ...prev, [mentorId]: error }));
			} finally {
				setLoadingMentorId(current => (current === mentorId ? null : current));
			}
		},
		[profilesByMentorId]
	);

	const handleToggleMentorship = useCallback(
		(item, rowKey, canExpand) => {
			setLinkError(null);

			if (!canExpand) {
				return;
			}

			if (expandedKey === rowKey) {
				setExpandedKey(null);
				return;
			}

			setExpandedKey(rowKey);
			if (item.mentorId) {
				void fetchMentorProfile(item.mentorId);
			}
		},
		[expandedKey, fetchMentorProfile]
	);

	const handleOpenExternalLink = useCallback(async (url, errorText) => {
		setLinkError(null);

		if (!isSafeExternalUrl(url)) {
			setLinkError(errorText);
			return;
		}

		try {
			await Linking.openURL(url.trim());
		} catch {
			setLinkError(errorText);
		}
	}, []);

	const handleConfirmSchedule = useCallback(
		async (item, rowKey, confirmed) => {
			if (!item?.id || confirmingKey) {
				return;
			}

			setConfirmingKey(rowKey);
			setScheduleErrorByKey(prev => ({ ...prev, [rowKey]: null }));
			setScheduleFeedbackByKey(prev => ({ ...prev, [rowKey]: null }));

			try {
				await mentorshipService.confirmSchedule(item.id, confirmed);
				setScheduleFeedbackByKey(prev => ({
					...prev,
					[rowKey]: confirmed
						? "Horário confirmado com sucesso."
						: "Horário recusado. A mentoria voltou para aguardando agendamento.",
				}));
				await loadMentorships({ refresh: true });
			} catch (error) {
				const parsed = parseError(error);
				const message = describeScheduleConfirmError(error, parsed.message).message;
				setScheduleErrorByKey(prev => ({ ...prev, [rowKey]: message }));
			} finally {
				setConfirmingKey(null);
			}
		},
		[confirmingKey, loadMentorships]
	);

	const isMultiple = mentorships.length > 1;
	const activeCount = mentorships.filter(
		item =>
			!isMentorshipCompleted(item) &&
			(typeof item.status !== "string" || item.status.trim().toLowerCase() !== "cancelled")
	).length;
	const completedCount = mentorships.filter(isMentorshipCompleted).length;
	const visibleMentorships = isMultiple
		? filterMentorshipsByGroup(mentorships, selectedFilter)
		: mentorships;

	const renderMentorshipContent = (item, index, { compactCard }) => {
		const key = item.id || `mentorship-${index}`;
		const areas = item.preferences?.expertise ?? [];
		const hasMentor = Boolean(item.mentorId);
		const isExpanded = expandedKey === key;
		const profile = hasMentor ? profilesByMentorId[item.mentorId] : null;
		const isLoadingProfile = hasMentor && loadingMentorId === item.mentorId;
		const profileError = hasMentor ? profileErrorsByMentorId[item.mentorId] : null;

		const session = item.scheduledSession;
		const showScheduledSession = item.status === "scheduled" && Boolean(session);
		const showConfirmActions = canConfirmSchedule(item);
		const showRequestChangeAction = canRequestMentorChange(item);
		const isChangeRequested =
			typeof item.status === "string" &&
			item.status.trim().toLowerCase() === "change_requested";
		const showEvaluateAction = canEvaluateMentorship(item);
		const isCompletedOrEvaluated =
			!isChangeRequested &&
			(item.status === "completed" || item.menteeFeedbackSubmitted === true);
		const canExpand =
			hasMentor ||
			(compactCard && (showScheduledSession || isChangeRequested || showEvaluateAction));
		const isDetailsExpanded = !compactCard || isExpanded;
		const formattedDateTime = showScheduledSession
			? formatScheduledDateTime(session.scheduledAt)
			: null;
		const formattedFormat = showScheduledSession
			? formatSessionFormatLabel(session.format)
			: null;
		const isConfirming = confirmingKey === key;
		const scheduleFeedback = scheduleFeedbackByKey[key];
		const scheduleError = scheduleErrorByKey[key];

		const scheduleConfirmActions = (
			<>
				{showConfirmActions ? (
					<View style={styles.confirmButtonsRow}>
						<Button
							mode="contained"
							compact
							loading={isConfirming}
							disabled={Boolean(confirmingKey)}
							onPress={() => void handleConfirmSchedule(item, key, true)}
							style={styles.confirmButton}>
							Confirmar horário
						</Button>
						<Button
							mode="outlined"
							compact
							disabled={Boolean(confirmingKey)}
							onPress={() => void handleConfirmSchedule(item, key, false)}
							style={styles.confirmButton}>
							Recusar horário
						</Button>
					</View>
				) : null}

				{scheduleError ? (
					<Text
						variant="bodySmall"
						accessibilityRole="alert"
						style={{ color: theme.colors.error }}>
						{scheduleError}
					</Text>
				) : null}
			</>
		);

		return (
			<>
				<Pressable
					disabled={!canExpand}
					onPress={() => handleToggleMentorship(item, key, canExpand)}
					accessibilityRole={canExpand ? "button" : undefined}
					style={styles.mentorshipRow}>
					<View style={styles.mentorshipDetails}>
						<Text
							variant="titleSmall"
							numberOfLines={compactCard && !isExpanded ? 1 : undefined}>
							{areas.length > 0 ? areas.join(", ") : "Mentoria"}
						</Text>
						<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
							{hasMentor
								? isExpanded
									? "Mentor atribuído · Toque para recolher"
									: "Mentor atribuído · Toque para ver perfil"
								: "Aguardando definição de mentor"}
						</Text>
					</View>
					<View style={styles.rowRight}>
						<Chip compact>{formatMentorshipStatusLabel(item.status)}</Chip>
						{compactCard && canExpand ? (
							<MaterialCommunityIcons
								name={isExpanded ? "chevron-up" : "chevron-down"}
								size={20}
								color={theme.colors.onSurfaceVariant}
							/>
						) : null}
					</View>
				</Pressable>

				{showScheduledSession ? (
					isDetailsExpanded ? (
						<View
							style={[
								styles.actionBox,
								{
									backgroundColor:
										session.confirmationStatus === "confirmed"
											? semantic.successBg
											: semantic.infoBg,
								},
							]}>
							<View style={styles.actionBoxHeader}>
								<Text
									variant="titleSmall"
									style={[
										styles.profileTitle,
										{
											color:
												session.confirmationStatus === "confirmed"
													? semantic.successText
													: semantic.infoText,
										},
									]}>
									Sessão agendada
								</Text>
								<Chip compact style={{ backgroundColor: theme.colors.surface }}>
									{formatConfirmationStatusLabel(session.confirmationStatus)}
								</Chip>
							</View>

							{formattedDateTime ? (
								<Text variant="bodyMedium">Data e horário: {formattedDateTime}</Text>
							) : null}
							{session.duration ? (
								<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
									Duração: {session.duration} min
								</Text>
							) : null}
							{formattedFormat ? (
								<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
									Formato: {formattedFormat}
								</Text>
							) : null}
							{session.location ? (
								<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
									Local: {session.location}
								</Text>
							) : null}

							{isSafeExternalUrl(session.meetingLink) ? (
								<Button
									mode="outlined"
									compact
									onPress={() =>
										void handleOpenExternalLink(
											session.meetingLink,
											"Não foi possível abrir o link da reunião."
										)
									}>
									Abrir link da reunião
								</Button>
							) : null}

							{scheduleConfirmActions}
						</View>
					) : (
						<View
							style={[
								styles.compactSummaryBox,
								{
									backgroundColor:
										session.confirmationStatus === "confirmed"
											? semantic.successBg
											: semantic.infoBg,
								},
							]}>
							<View style={styles.compactSummaryHeader}>
								<Text
									variant="bodySmall"
									style={{
										flex: 1,
										fontWeight: "600",
										color:
											session.confirmationStatus === "confirmed"
												? semantic.successText
												: semantic.infoText,
									}}>
									{formattedDateTime ? `Sessão: ${formattedDateTime}` : "Sessão agendada"}
								</Text>
								<Chip compact style={{ backgroundColor: theme.colors.surface }}>
									{formatConfirmationStatusLabel(session.confirmationStatus)}
								</Chip>
							</View>
							{scheduleConfirmActions}
						</View>
					)
				) : null}

				{scheduleFeedback ? (
					<Text
						variant="bodySmall"
						style={[styles.feedbackNotice, { color: theme.colors.primary }]}>
						{scheduleFeedback}
					</Text>
				) : null}

				{showRequestChangeAction ? (
					<View style={styles.changeActionRow}>
						<Button
							mode="text"
							compact
							icon="account-switch-outline"
							disabled={Boolean(confirmingKey)}
							onPress={() =>
								navigation.navigate("SolicitarTrocaMentor", {
									mentorshipId: item.id,
									expertise: areas,
								})
							}>
							Pedir troca de mentor
						</Button>
					</View>
				) : null}

				{isChangeRequested ? (
					isDetailsExpanded ? (
						<View style={[styles.actionBox, { backgroundColor: semantic.infoBg }]}>
							<Text
								variant="titleSmall"
								style={[styles.profileTitle, { color: semantic.infoText }]}>
								Troca de mentor em análise
							</Text>
							<Text variant="bodySmall" style={{ color: semantic.infoText }}>
								Um administrador está analisando sua solicitação.
							</Text>
						</View>
					) : (
						<View style={[styles.compactNoticeRow, { backgroundColor: semantic.infoBg }]}>
							<MaterialCommunityIcons name="clock-outline" size={16} color={semantic.infoText} />
							<Text variant="bodySmall" style={{ color: semantic.infoText, fontWeight: "600" }}>
								Troca de mentor em análise
							</Text>
						</View>
					)
				) : null}

				{showEvaluateAction ? (
					isDetailsExpanded ? (
						<View style={[styles.actionBox, { backgroundColor: semantic.warningBg }]}>
							<Text
								variant="titleSmall"
								style={[styles.profileTitle, { color: semantic.warningText }]}>
								Sessão realizada
							</Text>
							<Text variant="bodySmall" style={{ color: semantic.warningText }}>
								O mentor confirmou que a sessão aconteceu. Avalie sua experiência para
								concluir a mentoria.
							</Text>
							<Button
								mode="contained"
								onPress={() =>
									navigation.navigate("AvaliarMentoria", {
										mentorshipId: item.id,
										expertise: areas,
									})
								}>
								Avaliar mentoria
							</Button>
						</View>
					) : (
						<View style={[styles.compactEvaluateRow, { backgroundColor: semantic.warningBg }]}>
							<Text variant="labelLarge" style={{ color: semantic.warningText, flex: 1 }}>
								Sessão realizada
							</Text>
							<Button
								mode="contained"
								compact
								onPress={() =>
									navigation.navigate("AvaliarMentoria", {
										mentorshipId: item.id,
										expertise: areas,
									})
								}>
								Avaliar mentoria
							</Button>
						</View>
					)
				) : isCompletedOrEvaluated ? (
					<View style={styles.evaluatedRow}>
						<MaterialCommunityIcons
							name="check-circle-outline"
							size={18}
							color={semantic.successText}
						/>
						<Text variant="bodySmall" style={{ color: semantic.successText }}>
							Avaliação enviada
						</Text>
					</View>
				) : null}

				{hasMentor && isExpanded ? (
					<View
						style={[
							styles.mentorProfileBox,
							{ backgroundColor: theme.colors.surfaceVariant },
						]}>
						{isLoadingProfile && !profile ? (
							<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
								Carregando perfil do mentor...
							</Text>
						) : profileError ? (
							<View style={styles.stateBox}>
								<Text variant="bodyMedium" style={{ color: theme.colors.error }}>
									{parseError(profileError).message}
								</Text>
								<Button
									mode="outlined"
									compact
									onPress={() => void fetchMentorProfile(item.mentorId, { force: true })}>
									Tentar novamente
								</Button>
							</View>
						) : profile ? (
							<View style={styles.profileContent}>
								<Text variant="titleSmall" style={styles.profileTitle}>
									Perfil do mentor
								</Text>
								<Text variant="bodyMedium">
									{profile.miniBio || "Mini bio não informada."}
								</Text>

								{profile.areas.length > 0 ? (
									<View style={styles.chips}>
										{profile.areas.map(area => (
											<View
												key={area}
												style={[
													styles.staticChip,
													{ borderColor: theme.colors.outline },
												]}>
												<Text variant="labelLarge">{area}</Text>
											</View>
										))}
									</View>
								) : null}

								{isSafeExternalUrl(profile.schedulingLink) ? (
									<Button
										mode="contained"
										onPress={() =>
											void handleOpenExternalLink(
												profile.schedulingLink,
												"Não foi possível abrir o link de agendamento."
											)
										}>
										Abrir link de agendamento
									</Button>
								) : (
									<Text
										variant="bodySmall"
										style={{ color: theme.colors.onSurfaceVariant }}>
										Link de agendamento não disponível no momento.
									</Text>
								)}

								{linkError ? (
									<Text variant="bodySmall" style={{ color: theme.colors.error }}>
										{linkError}
									</Text>
								) : null}
							</View>
						) : null}
					</View>
				) : null}
			</>
		);
	};

	return (
		<ScrollView
			contentContainerStyle={styles.content}
			refreshControl={
				<RefreshControl
					refreshing={refreshing}
					onRefresh={() => loadMentorships({ refresh: true })}
					tintColor={theme.colors.primary}
				/>
			}>
			{hasStatusHero ? (
				<View style={styles.hero}>
					<View
						importantForAccessibility="no-hide-descendants"
						accessibilityElementsHidden
						style={[styles.illustration, { backgroundColor: theme.colors.primaryContainer }]}>
						<MaterialCommunityIcons name={info.icon} size={72} color={theme.colors.primary} />
					</View>

					<View style={[styles.badge, { backgroundColor: theme.colors.primaryContainer }]}>
						<Text variant="labelLarge" style={{ color: theme.colors.onPrimaryContainer }}>
							{info.label}
						</Text>
					</View>

					<Text variant="headlineSmall" accessibilityRole="header" style={styles.title}>
						{info.title}
					</Text>
					<Text variant="bodyMedium" style={[styles.message, { color: theme.colors.onSurfaceVariant }]}>
						{info.message}
					</Text>
				</View>
			) : null}

			{expertise.length > 0 ? (
				<Surface elevation={1} style={[styles.card, { backgroundColor: theme.colors.surface }]}>
					<Text variant="titleMedium" accessibilityRole="header" style={styles.cardTitle}>
						Áreas solicitadas
					</Text>
					<View style={styles.chips}>
						{expertise.map(name => (
							<View
								key={name}
								style={[styles.staticChip, { borderColor: theme.colors.outline }]}>
								<Text variant="labelLarge">{name}</Text>
							</View>
						))}
					</View>
				</Surface>
			) : null}

			{!isMultiple ? (
				<Surface
					elevation={1}
					style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: semantic.cardBorder }]}>
					<View style={styles.sectionHeader}>
						<Text variant="titleMedium" accessibilityRole="header" style={styles.cardTitle}>
							Minhas mentorias
						</Text>
						<Button
							compact
							onPress={() => loadMentorships({ refresh: true })}
							disabled={loadingList || refreshing}>
							Atualizar
						</Button>
					</View>

					{loadingList && mentorships.length === 0 ? (
						<View style={styles.loadingRow}>
							<ActivityIndicator color={theme.colors.primary} />
							<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
								Carregando mentorias...
							</Text>
						</View>
					) : listError ? (
						<View style={styles.stateBox}>
							<Text variant="bodyMedium" style={{ color: theme.colors.error }}>
								{parseError(listError).message}
							</Text>
							<Button mode="outlined" onPress={() => loadMentorships({ refresh: true })}>
								Tentar novamente
							</Button>
						</View>
					) : mentorships.length === 0 ? (
						<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
							Você ainda não possui mentorias registradas.
						</Text>
					) : (
						<View>{renderMentorshipContent(mentorships[0], 0, { compactCard: false })}</View>
					)}
				</Surface>
			) : (
				<View style={styles.multiSection}>
					<View style={styles.multiSectionHeader}>
						<View style={styles.multiSectionTitleWrap}>
							<Text variant="titleMedium" accessibilityRole="header" style={styles.cardTitle}>
								Minhas mentorias
							</Text>
							<Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
								{mentorships.length} mentorias
							</Text>
						</View>
						<Button
							compact
							onPress={() => loadMentorships({ refresh: true })}
							disabled={loadingList || refreshing}>
							Atualizar
						</Button>
					</View>

					<View style={styles.filterRow} accessibilityRole="radiogroup">
						<SelectableChip
							label={`Todas (${mentorships.length})`}
							selected={selectedFilter === "all"}
							onPress={() => setSelectedFilter("all")}
							role="radio"
						/>
						<SelectableChip
							label={`Ativas (${activeCount})`}
							selected={selectedFilter === "active"}
							onPress={() => setSelectedFilter("active")}
							role="radio"
						/>
						<SelectableChip
							label={`Concluídas (${completedCount})`}
							selected={selectedFilter === "completed"}
							onPress={() => setSelectedFilter("completed")}
							role="radio"
						/>
					</View>

					{visibleMentorships.length === 0 ? (
						<Surface
							elevation={1}
							style={[
								styles.card,
								{ backgroundColor: theme.colors.surface, borderColor: semantic.cardBorder },
							]}>
							<Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
								Nenhuma mentoria encontrada neste filtro.
							</Text>
							<Button mode="text" compact onPress={() => setSelectedFilter("all")}>
								Ver todas
							</Button>
						</Surface>
					) : (
						visibleMentorships.map((item, index) => {
							const key = item.id || `mentorship-${index}`;

							return (
								<Surface
									key={key}
									testID={`mentorship-card-${key}`}
									elevation={1}
									style={[
										styles.mentorshipCard,
										{
											backgroundColor: theme.colors.surface,
											borderColor: semantic.cardBorder,
											borderLeftColor: getStatusAccentColor(item.status, theme, semantic),
										},
									]}>
									{renderMentorshipContent(item, index, { compactCard: true })}
								</Surface>
							);
						})
					)}
				</View>
			)}

			<Button
				mode="contained"
				onPress={() => navigation.navigate("SolicitarMentoria")}
				style={styles.button}>
				Solicitar nova mentoria
			</Button>

			<Button
				mode="outlined"
				onPress={() => navigation.navigate("Inicio")}
				style={styles.secondaryButton}>
				Voltar ao início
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
	hero: {
		alignItems: "center",
		gap: 12,
		paddingVertical: 16,
	},
	illustration: {
		width: 144,
		height: 144,
		borderRadius: 72,
		alignItems: "center",
		justifyContent: "center",
	},
	badge: {
		paddingHorizontal: 14,
		paddingVertical: 6,
		borderRadius: 16,
	},
	title: {
		fontWeight: "700",
		textAlign: "center",
	},
	message: {
		textAlign: "center",
		paddingHorizontal: 8,
	},
	card: {
		padding: 20,
		borderRadius: 20,
		borderWidth: 1,
		gap: 12,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	cardTitle: {
		fontWeight: "700",
	},
	multiSection: {
		gap: 12,
	},
	multiSectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 4,
	},
	multiSectionTitleWrap: {
		gap: 2,
	},
	filterRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
	},
	mentorshipCard: {
		padding: 16,
		borderRadius: 18,
		borderWidth: 1,
		borderLeftWidth: 4,
		gap: 8,
	},
	rowRight: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	compactSummaryBox: {
		borderRadius: 12,
		padding: 10,
		gap: 8,
	},
	compactSummaryHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
	},
	compactNoticeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderRadius: 10,
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
	compactEvaluateRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
		borderRadius: 12,
		padding: 10,
	},
	chips: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
	},
	staticChip: {
		minHeight: 36,
		paddingHorizontal: 14,
		borderRadius: 18,
		borderWidth: 1,
		justifyContent: "center",
	},
	stateBox: {
		gap: 10,
		alignItems: "flex-start",
	},
	loadingRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 8,
	},
	changeActionRow: {
		alignItems: "flex-start",
		marginBottom: 8,
	},
	mentorshipRow: {
		minHeight: 56,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		paddingVertical: 10,
	},
	mentorshipDetails: {
		flex: 1,
		gap: 4,
	},
	actionBox: {
		borderRadius: 14,
		padding: 14,
		marginBottom: 10,
		gap: 8,
	},
	actionBoxHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		flexWrap: "wrap",
		gap: 8,
	},
	confirmButtonsRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		marginTop: 4,
	},
	confirmButton: {
		flexGrow: 1,
		borderRadius: 10,
	},
	feedbackNotice: {
		marginBottom: 10,
	},
	evaluatedRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginBottom: 10,
	},
	mentorProfileBox: {
		borderRadius: 14,
		padding: 14,
		marginBottom: 10,
	},
	profileContent: {
		gap: 10,
	},
	profileTitle: {
		fontWeight: "700",
	},
	button: {
		borderRadius: 12,
		marginTop: 8,
	},
	secondaryButton: {
		borderRadius: 12,
	},
});
