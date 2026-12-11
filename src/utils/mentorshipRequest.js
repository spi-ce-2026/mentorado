// Funções puras da solicitação de mentoria (sem React e sem chamadas HTTP).

export const EXPERTISE_REQUIRED_MESSAGE = "Selecione ao menos uma área de especialidade.";

const VOUCHER_NOT_AVAILABLE_MESSAGE =
	"Seu voucher não está disponível para esta solicitação. Confira seus créditos na aba Início.";

const DEFAULT_CATEGORY = "Outras áreas";

/**
 * Normaliza a resposta de GET /tags. Lança erro se o formato não for uma lista.
 * Mantém só tags com nome, remove duplicadas e define categoria padrão.
 */
export function normalizeTags(data) {
	if (!Array.isArray(data)) {
		throw new Error("A lista de áreas está em um formato inválido.");
	}

	const seen = new Set();
	const tags = [];

	data.forEach(tag => {
		const name = typeof tag?.name === "string" ? tag.name.trim() : "";
		if (!name || seen.has(name)) {
			return;
		}
		seen.add(name);

		const category = typeof tag.category === "string" && tag.category.trim()
			? tag.category.trim()
			: DEFAULT_CATEGORY;
		tags.push({ name, category });
	});

	return tags;
}

/** Agrupa tags por categoria, na ordem alfabética das categorias (pt-BR). */
export function groupTagsByCategory(tags) {
	const groups = new Map();

	tags.forEach(tag => {
		if (!groups.has(tag.category)) {
			groups.set(tag.category, []);
		}
		groups.get(tag.category).push(tag);
	});

	return [...groups.entries()]
		.sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
		.map(([category, items]) => ({ category, items }));
}

/** Adiciona o item se ausente, ou remove se presente. Não altera o array original. */
export function toggleItem(list, value) {
	return list.includes(value) ? list.filter(item => item !== value) : [...list, value];
}

/** Retorna um objeto com a mensagem de cada campo inválido. Vazio quando o formulário está válido. */
export function validateMentorshipForm({ expertise }) {
	const errors = {};
	if (!expertise || expertise.length === 0) {
		errors.expertise = EXPERTISE_REQUIRED_MESSAGE;
	}
	return errors;
}

/** Monta o objeto "preferences" do contrato de POST /mentorships. */
export function buildPreferences({ expertise, availableTimes, preferredLanguage, sessionFormat }) {
	return {
		expertise: [...expertise],
		availableTimes: [...availableTimes],
		preferredLanguage,
		sessionFormat,
	};
}

/**
 * Interpreta o erro de POST /mentorships.
 * @param {object} error - erro do axios
 * @param {string} fallbackMessage - mensagem genérica (ex.: a de parseError)
 * @returns {{ code: string|null, message: string }}
 */
export function describeSubmitError(error, fallbackMessage) {
	const code = error?.response?.data?.error ?? null;

	if (code === "voucher_required") {
		return {
			code,
			message: "Para solicitar uma mentoria, você precisa ter um crédito de voucher.",
		};
	}

	if (code === "voucher_not_available") {
		return { code, message: VOUCHER_NOT_AVAILABLE_MESSAGE };
	}

	return { code, message: fallbackMessage };
}

export const NO_CREDITS_MESSAGE =
	"Você não tem créditos de voucher disponíveis para solicitar uma mentoria.";

/** Normaliza a resposta de GET /admin/vouchers/mine em uma lista de vouchers. */
export function normalizeVoucherList(data) {
	if (Array.isArray(data)) {
		return data;
	}

	if (Array.isArray(data?.vouchers)) {
		return data.vouchers;
	}

	throw new Error("A resposta do histórico de vouchers está em um formato inválido.");
}

/**
 * Conta créditos disponíveis de forma defensiva: vouchers com status "redeemed"
 * cujo id ainda não esteja vinculado como voucherId em nenhuma mentoria.
 */
export function countAvailableCredits(vouchers, mentorships = []) {
	if (!Array.isArray(vouchers)) {
		return 0;
	}

	const usedIds = new Set();
	if (Array.isArray(mentorships)) {
		mentorships.forEach(mentorship => {
			if (mentorship?.voucherId) {
				usedIds.add(mentorship.voucherId);
			}
		});
	}

	return vouchers.filter(voucher => {
		const status =
			typeof voucher?.status === "string" ? voucher.status.trim().toLowerCase() : "";
		if (status !== "redeemed") {
			return false;
		}
		return !(voucher.id && usedIds.has(voucher.id));
	}).length;
}

const STATUS_INFO = {
	pending_match: {
		icon: "account-search-outline",
		label: "Buscando mentor",
		title: "Estamos procurando um mentor para você",
		message:
			"Recebemos sua solicitação de mentoria. Assim que um mentor for definido, a mentoria será atualizada.",
	},
	matched: {
		icon: "account-check-outline",
		label: "Mentor definido",
		title: "Sua solicitação já tem um mentor",
		message: "Um mentor foi definido para a sua solicitação. O horário ainda precisa ser agendado.",
	},
	change_requested: {
		icon: "account-switch-outline",
		label: "Troca solicitada",
		title: "Pedido de troca em análise",
		message:
			"Um administrador vai analisar sua justificativa. Se aprovado, buscaremos outro mentor para você.",
	},
};

const UNKNOWN_STATUS_INFO = {
	icon: "check-circle-outline",
	label: "Solicitação recebida",
	title: "Sua solicitação foi recebida",
	message: "Os detalhes desta solicitação ainda não estão disponíveis nesta tela.",
};

/** Texto de acompanhamento para cada status. Status desconhecido não é tratado como espera. */
export function getMentorshipStatusInfo(status) {
	return STATUS_INFO[status] || UNKNOWN_STATUS_INFO;
}

const SIMPLE_STATUS_LABELS = {
	pending_match: "buscando mentor",
	matched: "aguardando agendamento",
	scheduled: "agendada",
	in_progress: "em andamento",
	completed: "concluída",
	change_requested: "troca solicitada",
};

/** Traduz o status técnico da mentoria para uma linguagem simples para maior compreensão (UC09). */
export function formatMentorshipStatusLabel(status) {
	if (!status || typeof status !== "string") {
		return "status não informado";
	}

	const normalized = status.trim().toLowerCase();
	return SIMPLE_STATUS_LABELS[normalized] || status.trim();
}

/** Transforma a resposta do GET /mentorships/mentee em uma lista de mentorias */
export function normalizeMentorships(data) {
	if (Array.isArray(data)) {
		return data;
	}

	if (Array.isArray(data?.mentorships)) {
		return data.mentorships;
	}

	if (Array.isArray(data?.content)) {
		return data.content;
	}

	throw new Error("A lista de mentorias está em um formato inválido.");
}

/** Normaliza o perfil do mentor retornado por GET /profiles/mentor/{mentorId}. */
export function normalizeMentorProfile(data) {
	const profile = data?.profile ?? data ?? {};
	const rawAreas = Array.isArray(profile.areas)
		? profile.areas
		: Array.isArray(profile.expertise)
			? profile.expertise
			: [];

	const areas = rawAreas
		.map(area => (typeof area === "string" ? area.trim() : area?.name?.trim?.() || ""))
		.filter(Boolean);

	const miniBio = typeof profile.miniBio === "string" ? profile.miniBio.trim() : "";
	const rawLink =
		typeof profile.schedulingLink === "string"
			? profile.schedulingLink.trim()
			: typeof profile.schedulingUrl === "string"
				? profile.schedulingUrl.trim()
				: "";

	return {
		miniBio,
		areas,
		schedulingLink: rawLink,
	};
}

/** Verifica se o link externo usa protocolo http/https antes de abrir no navegador/app externo. */
export function isSafeExternalUrl(url) {
	if (!url || typeof url !== "string") {
		return false;
	}

	try {
		const parsed = new URL(url.trim());
		return parsed.protocol === "https:" || parsed.protocol === "http:";
	} catch {
		return false;
	}
}

const CONFIRMATION_STATUS_LABELS = {
	pending: "Aguardando sua confirmação",
	confirmed: "Horário confirmado",
	rejected: "Horário recusado",
};

const SESSION_FORMAT_LABELS = {
	video: "Vídeo",
	online: "Online",
	in_person: "Presencial",
	presencial: "Presencial",
};

/**
 * Formata a data/hora de scheduledAt preservando o horário local sem deslocamento de fuso.
 * O backend grava horários locais sem fuso (ex.: "2026-12-01T14:00:00").
 */
export function formatScheduledDateTime(value) {
	if (!value || typeof value !== "string") {
		return null;
	}

	const trimmed = value.trim();
	const localMatch = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(trimmed);
	if (localMatch) {
		const [, year, month, day, hour, minute] = localMatch;
		return `${day}/${month}/${year} às ${hour}:${minute}`;
	}

	const parsed = new Date(trimmed);
	if (Number.isNaN(parsed.getTime())) {
		return null;
	}

	const datePart = parsed.toLocaleDateString("pt-BR");
	const timePart = parsed.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
	return `${datePart} às ${timePart}`;
}

/** Traduz confirmationStatus da sessão agendada. */
export function formatConfirmationStatusLabel(status) {
	if (!status || typeof status !== "string") {
		return CONFIRMATION_STATUS_LABELS.pending;
	}
	const normalized = status.trim().toLowerCase();
	return CONFIRMATION_STATUS_LABELS[normalized] || status.trim();
}

/** Traduz o formato da sessão agendada. */
export function formatSessionFormatLabel(format) {
	if (!format || typeof format !== "string") {
		return null;
	}
	const normalized = format.trim().toLowerCase();
	return SESSION_FORMAT_LABELS[normalized] || format.trim();
}

/** Indica se o mentorado pode confirmar ou recusar o horário da sessão agendada. */
export function canConfirmSchedule(mentorship) {
	if (!mentorship || mentorship.status !== "scheduled" || !mentorship.scheduledSession) {
		return false;
	}
	const confirmation = mentorship.scheduledSession.confirmationStatus;
	return typeof confirmation !== "string" || confirmation.trim().toLowerCase() !== "confirmed";
}

/** Indica se a mentoria está liberada para avaliação do mentorado (RN42 e RN47). */
export function canEvaluateMentorship(mentorship) {
	if (!mentorship) {
		return false;
	}
	return mentorship.status === "in_progress" && mentorship.menteeFeedbackSubmitted !== true;
}

const isValidRating = value => Number.isInteger(value) && value >= 1 && value <= 5;

/** Valida os campos obrigatórios de 1 a 5 estrelas da avaliação (RN43). */
export function validateMenteeFeedback({ rating, mentorHelpfulness, goalAchievement }) {
	const errors = {};

	if (!isValidRating(rating)) {
		errors.rating = "Selecione uma nota geral de 1 a 5 estrelas.";
	}
	if (!isValidRating(mentorHelpfulness)) {
		errors.mentorHelpfulness = "Avalie a ajuda do mentor de 1 a 5 estrelas.";
	}
	if (!isValidRating(goalAchievement)) {
		errors.goalAchievement = "Avalie o quanto a meta foi atingida de 1 a 5 estrelas.";
	}

	return errors;
}

/** Monta o payload de POST /mentorships/{id}/feedback/mentee (UC08). */
export function buildMenteeFeedbackPayload({ rating, feedback, mentorHelpfulness, goalAchievement }) {
	return {
		rating,
		feedback: typeof feedback === "string" ? feedback.trim() : "",
		mentorHelpfulness,
		goalAchievement,
	};
}

/** O backend gera voucher de recompensa quando rating >= 4 e goalAchievement >= 4. */
export function isEligibleForRewardVoucher({ rating, goalAchievement }) {
	return isValidRating(rating) && isValidRating(goalAchievement) && rating >= 4 && goalAchievement >= 4;
}

/** Interpreta erros conhecidos de POST /mentorships/{id}/schedule/confirm. */
export function describeScheduleConfirmError(error, fallbackMessage) {
	const code = error?.response?.data?.error ?? null;

	if (code === "no_scheduled_session") {
		return {
			code,
			message: "Não há um horário agendado disponível para confirmar.",
		};
	}

	return { code, message: fallbackMessage };
}

/** Interpreta erros conhecidos de POST /mentorships/{id}/feedback/mentee (UC08). */
export function describeFeedbackError(error, fallbackMessage) {
	const code = error?.response?.data?.error ?? null;

	if (code === "mentorship_not_in_progress") {
		return {
			code,
			message: "A avaliação só fica disponível depois que o mentor informar que a sessão aconteceu.",
		};
	}

	if (code === "feedback_already_submitted") {
		return {
			code,
			message: "Você já enviou a avaliação desta mentoria.",
		};
	}

	return { code, message: fallbackMessage };
}

export const CHANGE_REASON_MIN_LENGTH = 20;

/** Indica se o mentorado pode solicitar troca de mentor (UC07: mentor atribuído e antes da sessão). */
export function canRequestMentorChange(mentorship) {
	if (!mentorship?.id || !mentorship?.mentorId || typeof mentorship.status !== "string") {
		return false;
	}
	const normalized = mentorship.status.trim().toLowerCase();
	return normalized === "matched" || normalized === "scheduled";
}

/** Valida justificativa da troca de mentor (RN38: mínimo de 20 caracteres). */
export function validateMentorChangeReason(reason) {
	const trimmedLength = typeof reason === "string" ? reason.trim().length : 0;
	if (trimmedLength >= CHANGE_REASON_MIN_LENGTH) {
		return {};
	}
	const missing = CHANGE_REASON_MIN_LENGTH - trimmedLength;
	return {
		reason: `A justificativa deve ter pelo menos ${CHANGE_REASON_MIN_LENGTH} caracteres. Faltam ${missing}.`,
	};
}

/** Interpreta erros conhecidos de POST /mentorships/{id}/request-change (UC07). */
export function describeMentorChangeError(error, fallbackMessage) {
	const code = error?.response?.data?.error ?? null;
	const status = error?.response?.status ?? null;

	if (status === 409 || (typeof code === "string" && code.toLowerCase().includes("status"))) {
		return {
			code,
			message:
				"Esta mentoria não permite mais pedir troca de mentor. Atualize a lista para ver o status atual.",
		};
	}

	if (status === 403) {
		return {
			code,
			message: "Você não tem permissão para pedir a troca nesta mentoria.",
		};
	}

	if (status === 404) {
		return {
			code,
			message: "Mentoria não encontrada. Atualize a lista e tente novamente.",
		};
	}

	return { code, message: fallbackMessage };
}

/** Indica se a mentoria já foi concluída ou avaliada pelo mentorado. */
export function isMentorshipCompleted(mentorship) {
	if (!mentorship) {
		return false;
	}
	if (mentorship.menteeFeedbackSubmitted === true) {
		return true;
	}
	return typeof mentorship.status === "string" && mentorship.status.trim().toLowerCase() === "completed";
}

/** Filtra a lista de mentorias para exibição em abas/chips (all, active, completed). */
export function filterMentorshipsByGroup(mentorships, group = "all") {
	if (!Array.isArray(mentorships)) {
		return [];
	}
	if (group === "completed") {
		return mentorships.filter(isMentorshipCompleted);
	}
	if (group === "active") {
		return mentorships.filter(item => {
			if (isMentorshipCompleted(item)) {
				return false;
			}
			const normalized = typeof item?.status === "string" ? item.status.trim().toLowerCase() : "";
			return normalized !== "cancelled";
		});
	}
	return mentorships;
}