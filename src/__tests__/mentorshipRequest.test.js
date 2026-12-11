import {
	buildMenteeFeedbackPayload,
	buildPreferences,
	canConfirmSchedule,
	canEvaluateMentorship,
	canRequestMentorChange,
	countAvailableCredits,
	describeFeedbackError,
	describeMentorChangeError,
	describeScheduleConfirmError,
	describeSubmitError,
	filterMentorshipsByGroup,
	formatConfirmationStatusLabel,
	formatScheduledDateTime,
	formatSessionFormatLabel,
	getMentorshipStatusInfo,
	groupTagsByCategory,
	isEligibleForRewardVoucher,
	isMentorshipCompleted,
	normalizeTags,
	normalizeVoucherList,
	toggleItem,
	validateMenteeFeedback,
	validateMentorChangeReason,
	validateMentorshipForm,
} from "../utils/mentorshipRequest";

describe("mentorshipRequest utils", () => {
	it("normaliza tags, remove duplicadas e define categoria padrão", () => {
		const tags = normalizeTags([
			{ name: " Java ", category: "Tecnologia" },
			{ name: "Java", category: "Tecnologia" },
			{ name: "Carreira" },
			{ name: "" },
		]);

		expect(tags).toEqual([
			{ name: "Java", category: "Tecnologia" },
			{ name: "Carreira", category: "Outras áreas" },
		]);
	});

	it("rejeita resposta de /tags que não é uma lista", () => {
		expect(() => normalizeTags({ tags: [] })).toThrow("formato inválido");
	});

	it("agrupa tags por categoria em ordem alfabética", () => {
		const groups = groupTagsByCategory([
			{ name: "Java", category: "Tecnologia" },
			{ name: "Liderança", category: "Gestão" },
			{ name: "Python", category: "Tecnologia" },
		]);

		expect(groups.map(g => g.category)).toEqual(["Gestão", "Tecnologia"]);
		expect(groups[1].items.map(i => i.name)).toEqual(["Java", "Python"]);
	});

	it("alterna itens sem mutar o array original", () => {
		const original = ["Java"];
		expect(toggleItem(original, "Dados")).toEqual(["Java", "Dados"]);
		expect(toggleItem(original, "Java")).toEqual([]);
		expect(original).toEqual(["Java"]);
	});

	it("exige ao menos uma área", () => {
		expect(validateMentorshipForm({ expertise: [] })).toEqual({
			expertise: "Selecione ao menos uma área de especialidade.",
		});
		expect(validateMentorshipForm({ expertise: ["Java"] })).toEqual({});
	});

	it("monta o payload preferences conforme docs/API.md", () => {
		expect(
			buildPreferences({
				expertise: ["Java", "Dados"],
				availableTimes: [],
				preferredLanguage: "Português",
				sessionFormat: "online",
			})
		).toEqual({
			expertise: ["Java", "Dados"],
			availableTimes: [],
			preferredLanguage: "Português",
			sessionFormat: "online",
		});
	});

	it("reconhece voucher_required e voucher_not_available pelo código do backend", () => {
		const required = describeSubmitError(
			{ response: { data: { error: "voucher_required" } } },
			"fallback"
		);
		expect(required.code).toBe("voucher_required");
		expect(required.message).toContain("voucher");

		const notAvailable = describeSubmitError(
			{ response: { data: { error: "voucher_not_available" } } },
			"fallback"
		);
		expect(notAvailable.code).toBe("voucher_not_available");

		expect(describeSubmitError({ response: { status: 500 } }, "Erro no servidor")).toEqual({
			code: null,
			message: "Erro no servidor",
		});
	});

	it("não trata status desconhecido como espera", () => {
		expect(getMentorshipStatusInfo("pending_match").label).toBe("Buscando mentor");
		expect(getMentorshipStatusInfo("matched").label).toBe("Mentor definido");
		expect(getMentorshipStatusInfo("alguma_coisa_nova").label).toBe("Solicitação recebida");
		expect(getMentorshipStatusInfo(null).label).toBe("Solicitação recebida");
	});

	it("formata data e hora da sessão agendada sem deslocar o fuso local", () => {
		expect(formatScheduledDateTime("2026-12-01T14:30:00")).toBe("01/12/2026 às 14:30");
		expect(formatScheduledDateTime("2026-12-04 09:05")).toBe("04/12/2026 às 09:05");
		expect(formatScheduledDateTime("")).toBeNull();
		expect(formatScheduledDateTime("data-invalida")).toBeNull();
	});

	it("traduz confirmationStatus e formato da sessão", () => {
		expect(formatConfirmationStatusLabel("pending")).toBe("Aguardando sua confirmação");
		expect(formatConfirmationStatusLabel("confirmed")).toBe("Horário confirmado");
		expect(formatConfirmationStatusLabel("rejected")).toBe("Horário recusado");
		expect(formatSessionFormatLabel("video")).toBe("Vídeo");
		expect(formatSessionFormatLabel("in_person")).toBe("Presencial");
	});

	it("controla quando confirmar horário e quando avaliar mentoria", () => {
		expect(
			canConfirmSchedule({ status: "scheduled", scheduledSession: { confirmationStatus: "pending" } })
		).toBe(true);
		expect(
			canConfirmSchedule({ status: "scheduled", scheduledSession: { confirmationStatus: "confirmed" } })
		).toBe(false);
		expect(canConfirmSchedule({ status: "matched", scheduledSession: null })).toBe(false);

		expect(canEvaluateMentorship({ status: "in_progress", menteeFeedbackSubmitted: false })).toBe(true);
		expect(canEvaluateMentorship({ status: "in_progress", menteeFeedbackSubmitted: true })).toBe(false);
		expect(canEvaluateMentorship({ status: "scheduled", menteeFeedbackSubmitted: false })).toBe(false);
		expect(canEvaluateMentorship({ status: "completed", menteeFeedbackSubmitted: true })).toBe(false);
	});

	it("valida notas de 1 a 5 da avaliação UC08 e monta o payload", () => {
		const invalid = validateMenteeFeedback({ rating: 0, mentorHelpfulness: 6, goalAchievement: -1 });
		expect(invalid.rating).toBeTruthy();
		expect(invalid.mentorHelpfulness).toBeTruthy();
		expect(invalid.goalAchievement).toBeTruthy();

		expect(
			validateMenteeFeedback({ rating: 5, mentorHelpfulness: 4, goalAchievement: 4 })
		).toEqual({});

		expect(
			buildMenteeFeedbackPayload({
				rating: 5,
				feedback: "  Excelente sessão!  ",
				mentorHelpfulness: 5,
				goalAchievement: 4,
			})
		).toEqual({
			rating: 5,
			feedback: "Excelente sessão!",
			mentorHelpfulness: 5,
			goalAchievement: 4,
		});

		expect(isEligibleForRewardVoucher({ rating: 4, goalAchievement: 4 })).toBe(true);
		expect(isEligibleForRewardVoucher({ rating: 5, goalAchievement: 3 })).toBe(false);
	});

	it("traduz códigos de erro de confirmação de horário e avaliação", () => {
		expect(
			describeScheduleConfirmError(
				{ response: { data: { error: "no_scheduled_session" } } },
				"fallback"
			).message
		).toContain("horário agendado");

		expect(
			describeFeedbackError(
				{ response: { data: { error: "mentorship_not_in_progress" } } },
				"fallback"
			).message
		).toContain("sessão aconteceu");

		expect(
			describeFeedbackError(
				{ response: { data: { error: "feedback_already_submitted" } } },
				"fallback"
			).message
		).toContain("já enviou");
	});

	it("verifica elegibilidade e valida justificativa de troca de mentor (UC07 / RN38)", () => {
		expect(
			canRequestMentorChange({ id: "m-1", mentorId: "mentor-1", status: "matched" })
		).toBe(true);
		expect(
			canRequestMentorChange({ id: "m-2", mentorId: "mentor-1", status: "scheduled" })
		).toBe(true);
		expect(
			canRequestMentorChange({ id: "m-3", mentorId: null, status: "matched" })
		).toBe(false);
		expect(
			canRequestMentorChange({ id: "m-4", mentorId: "mentor-1", status: "in_progress" })
		).toBe(false);
		expect(
			canRequestMentorChange({ id: "m-5", mentorId: "mentor-1", status: "completed" })
		).toBe(false);
		expect(
			canRequestMentorChange({ id: "m-6", mentorId: "mentor-1", status: "change_requested" })
		).toBe(false);

		expect(validateMentorChangeReason("a".repeat(19))).toEqual({
			reason: "A justificativa deve ter pelo menos 20 caracteres. Faltam 1.",
		});
		expect(validateMentorChangeReason(`   ${"a".repeat(10)}   `)).toEqual({
			reason: "A justificativa deve ter pelo menos 20 caracteres. Faltam 10.",
		});
		expect(validateMentorChangeReason("a".repeat(20))).toEqual({});

		expect(
			describeMentorChangeError({ response: { status: 409, data: {} } }, "fallback").message
		).toContain("não permite mais pedir troca");
		expect(
			describeMentorChangeError({ response: { status: 403, data: {} } }, "fallback").message
		).toContain("não tem permissão");
		expect(
			describeMentorChangeError({ response: { status: 500, data: {} } }, "fallback").message
		).toBe("fallback");
	});

	it("normaliza vouchers e conta créditos disponíveis ignorando os já vinculados a mentorias", () => {
		expect(normalizeVoucherList([{ id: "v-1" }])).toEqual([{ id: "v-1" }]);
		expect(normalizeVoucherList({ vouchers: [{ id: "v-2" }] })).toEqual([{ id: "v-2" }]);
		expect(() => normalizeVoucherList({ data: [] })).toThrow("formato inválido");

		const vouchers = [
			{ id: "v-1", status: "redeemed" },
			{ id: "v-2", status: "redeemed" },
			{ id: "v-3", status: "used" },
			{ id: "v-4", status: "active" },
		];

		expect(countAvailableCredits(vouchers)).toBe(2);
		expect(
			countAvailableCredits(vouchers, [{ id: "m-1", voucherId: "v-1", status: "matched" }])
		).toBe(1);
		expect(
			countAvailableCredits(vouchers, [
				{ id: "m-1", voucherId: "v-1", status: "matched" },
				{ id: "m-2", voucherId: "v-2", status: "completed" },
			])
		).toBe(0);
	});

	it("classifica mentorias concluídas e filtra grupos (all, active, completed)", () => {
		const list = [
			{ id: "m-1", status: "matched" },
			{ id: "m-2", status: "in_progress", menteeFeedbackSubmitted: true },
			{ id: "m-3", status: "completed" },
			{ id: "m-4", status: "cancelled" },
		];

		expect(isMentorshipCompleted(list[0])).toBe(false);
		expect(isMentorshipCompleted(list[1])).toBe(true);
		expect(isMentorshipCompleted(list[2])).toBe(true);

		expect(filterMentorshipsByGroup(list, "all").map(i => i.id)).toEqual([
			"m-1",
			"m-2",
			"m-3",
			"m-4",
		]);
		expect(filterMentorshipsByGroup(list, "active").map(i => i.id)).toEqual(["m-1"]);
		expect(filterMentorshipsByGroup(list, "completed").map(i => i.id)).toEqual(["m-2", "m-3"]);
	});
});
