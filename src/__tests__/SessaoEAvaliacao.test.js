import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { PaperProvider } from "react-native-paper";

import AcompanhamentoMentoriaScreen from "../screens/AcompanhamentoMentoriaScreen";
import AvaliarMentoriaScreen from "../screens/AvaliarMentoriaScreen";
import { mentorshipService } from "../services/mentorshipService";

jest.mock("@mentorias/auth", () => ({
	parseError: jest.requireActual("../../packages/auth/src/errorHandler").parseError,
}));

jest.mock("@expo/vector-icons", () => ({
	MaterialCommunityIcons: () => null,
}));

jest.mock("../services/mentorshipService", () => ({
	mentorshipService: {
		create: jest.fn(),
		listMine: jest.fn(),
		confirmSchedule: jest.fn(),
		submitMenteeFeedback: jest.fn(),
	},
}));

jest.mock("../services/mentorProfileService", () => ({
	mentorProfileService: {
		getByMentorId: jest.fn(),
	},
}));

describe("Sprint 4 — Confirmação de horário (AcompanhamentoMentoriaScreen)", () => {
	beforeEach(() => {
		jest.resetAllMocks();
	});

	const renderTracking = (params = {}, navigation = { navigate: jest.fn() }) => {
		render(
			<PaperProvider>
				<AcompanhamentoMentoriaScreen route={{ params }} navigation={navigation} />
			</PaperProvider>
		);
		return navigation;
	};

	it("exibe detalhes da sessão agendada e permite confirmar o horário", async () => {
		const openUrlSpy = jest.spyOn(Linking, "openURL").mockResolvedValue(true);

		mentorshipService.listMine
			.mockResolvedValueOnce({
				data: [
					{
						id: "ment-10",
						status: "scheduled",
						mentorId: "mentor-1",
						preferences: { expertise: ["Java", "Spring Boot"] },
						scheduledSession: {
							scheduledAt: "2026-12-04T15:00:00",
							duration: 60,
							format: "video",
							meetingLink: "https://meet.google.com/abc-defg-hij",
							confirmationStatus: "pending",
						},
					},
				],
			})
			.mockResolvedValueOnce({
				data: [
					{
						id: "ment-10",
						status: "scheduled",
						mentorId: "mentor-1",
						preferences: { expertise: ["Java", "Spring Boot"] },
						scheduledSession: {
							scheduledAt: "2026-12-04T15:00:00",
							duration: 60,
							format: "video",
							meetingLink: "https://meet.google.com/abc-defg-hij",
							confirmationStatus: "confirmed",
						},
					},
				],
			});

		mentorshipService.confirmSchedule.mockResolvedValueOnce({ data: {} });

		renderTracking();

		expect(await screen.findByText("Sessão agendada")).toBeTruthy();
		expect(screen.getByText("Data e horário: 04/12/2026 às 15:00")).toBeTruthy();
		expect(screen.getByText("Duração: 60 min")).toBeTruthy();
		expect(screen.getByText("Formato: Vídeo")).toBeTruthy();
		expect(screen.getByText("Aguardando sua confirmação")).toBeTruthy();

		fireEvent.press(screen.getByRole("button", { name: "Abrir link da reunião" }));
		await waitFor(() => {
			expect(openUrlSpy).toHaveBeenCalledWith("https://meet.google.com/abc-defg-hij");
		});

		fireEvent.press(screen.getByRole("button", { name: "Confirmar horário" }));

		await waitFor(() => {
			expect(mentorshipService.confirmSchedule).toHaveBeenCalledWith("ment-10", true);
		});
		expect(await screen.findByText("Horário confirmado com sucesso.")).toBeTruthy();
		expect(await screen.findByText("Horário confirmado")).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Confirmar horário" })).toBeNull();

		openUrlSpy.mockRestore();
	});

	it("permite recusar o horário e recarrega a lista", async () => {
		mentorshipService.listMine
			.mockResolvedValueOnce({
				data: [
					{
						id: "ment-11",
						status: "scheduled",
						mentorId: "mentor-2",
						preferences: { expertise: ["React Native"] },
						scheduledSession: {
							scheduledAt: "2026-12-05T10:00:00",
							confirmationStatus: "pending",
						},
					},
				],
			})
			.mockResolvedValueOnce({
				data: [
					{
						id: "ment-11",
						status: "matched",
						mentorId: "mentor-2",
						preferences: { expertise: ["React Native"] },
						scheduledSession: {
							scheduledAt: "2026-12-05T10:00:00",
							confirmationStatus: "rejected",
						},
					},
				],
			});

		mentorshipService.confirmSchedule.mockResolvedValueOnce({ data: {} });

		renderTracking();

		fireEvent.press(await screen.findByRole("button", { name: "Recusar horário" }));

		await waitFor(() => {
			expect(mentorshipService.confirmSchedule).toHaveBeenCalledWith("ment-11", false);
		});
		expect(
			await screen.findByText("Horário recusado. A mentoria voltou para aguardando agendamento.")
		).toBeTruthy();
	});

	it("exibe erro amigável quando a API retorna no_scheduled_session", async () => {
		mentorshipService.listMine.mockResolvedValueOnce({
			data: [
				{
					id: "ment-12",
					status: "scheduled",
					mentorId: "mentor-3",
					preferences: { expertise: ["Dados"] },
					scheduledSession: {
						scheduledAt: "2026-12-06T11:00:00",
						confirmationStatus: "pending",
					},
				},
			],
		});

		mentorshipService.confirmSchedule.mockRejectedValueOnce({
			response: { status: 400, data: { error: "no_scheduled_session" } },
		});

		renderTracking();

		fireEvent.press(await screen.findByRole("button", { name: "Confirmar horário" }));

		expect(
			await screen.findByText("Não há um horário agendado disponível para confirmar.")
		).toBeTruthy();
	});

	it("exibe o botão Avaliar mentoria apenas em status in_progress e navega para AvaliarMentoria", async () => {
		mentorshipService.listMine.mockResolvedValueOnce({
			data: [
				{
					id: "ment-20",
					status: "in_progress",
					mentorId: "mentor-5",
					menteeFeedbackSubmitted: false,
					preferences: { expertise: ["Java"] },
				},
				{
					id: "ment-21",
					status: "completed",
					mentorId: "mentor-6",
					menteeFeedbackSubmitted: true,
					preferences: { expertise: ["Python"] },
				},
			],
		});

		const navigation = renderTracking();

		const evaluateButton = await screen.findByRole("button", { name: "Avaliar mentoria" });
		expect(screen.getByText("Avaliação enviada")).toBeTruthy();

		fireEvent.press(evaluateButton);

		expect(navigation.navigate).toHaveBeenCalledWith("AvaliarMentoria", {
			mentorshipId: "ment-20",
			expertise: ["Java"],
		});
	});
});

describe("Sprint 4 — UC08 Avaliação da mentoria (AvaliarMentoriaScreen)", () => {
	beforeEach(() => {
		jest.resetAllMocks();
	});

	const renderEvaluation = (
		params = { mentorshipId: "ment-30", expertise: ["Java", "Carreira"] },
		navigation = { navigate: jest.fn() }
	) => {
		render(
			<PaperProvider>
				<AvaliarMentoriaScreen route={{ params }} navigation={navigation} />
			</PaperProvider>
		);
		return navigation;
	};

	it("bloqueia envio sem estrelas selecionadas (RN43)", () => {
		renderEvaluation();

		fireEvent.press(screen.getByRole("button", { name: "Enviar avaliação" }));

		expect(screen.getByText("Selecione uma nota geral de 1 a 5 estrelas.")).toBeTruthy();
		expect(screen.getByText("Avalie a ajuda do mentor de 1 a 5 estrelas.")).toBeTruthy();
		expect(
			screen.getByText("Avalie o quanto a meta foi atingida de 1 a 5 estrelas.")
		).toBeTruthy();
		expect(mentorshipService.submitMenteeFeedback).not.toHaveBeenCalled();
	});

	it("envia avaliação completa com comentário opcional e exibe aviso de voucher de recompensa", async () => {
		mentorshipService.submitMenteeFeedback.mockResolvedValueOnce({ data: {} });

		const navigation = renderEvaluation();

		fireEvent.press(screen.getByRole("radio", { name: "Avaliação geral: 5 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Ajuda do mentor: 4 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Meta atingida: 5 estrelas" }));
		fireEvent.changeText(
			screen.getByLabelText("Comentário sobre a mentoria"),
			"  Sessão muito esclarecedora!  "
		);

		fireEvent.press(screen.getByRole("button", { name: "Enviar avaliação" }));

		await waitFor(() => {
			expect(mentorshipService.submitMenteeFeedback).toHaveBeenCalledWith("ment-30", {
				rating: 5,
				feedback: "Sessão muito esclarecedora!",
				mentorHelpfulness: 4,
				goalAchievement: 5,
			});
		});

		expect(await screen.findByText("Avaliação enviada com sucesso!")).toBeTruthy();
		expect(screen.getByText("Voucher de recompensa liberado")).toBeTruthy();

		fireEvent.press(screen.getByRole("button", { name: "Voltar ao acompanhamento" }));
		expect(navigation.navigate).toHaveBeenCalledWith(
			"AcompanhamentoMentoria",
			expect.objectContaining({ refreshAt: expect.any(Number) })
		);
	});

	it("permite envio sem comentário e não exibe voucher de recompensa quando nota < 4", async () => {
		mentorshipService.submitMenteeFeedback.mockResolvedValueOnce({ data: {} });

		renderEvaluation();

		fireEvent.press(screen.getByRole("radio", { name: "Avaliação geral: 3 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Ajuda do mentor: 3 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Meta atingida: 3 estrelas" }));

		fireEvent.press(screen.getByRole("button", { name: "Enviar avaliação" }));

		await waitFor(() => {
			expect(mentorshipService.submitMenteeFeedback).toHaveBeenCalledWith("ment-30", {
				rating: 3,
				feedback: "",
				mentorHelpfulness: 3,
				goalAchievement: 3,
			});
		});

		expect(await screen.findByText("Avaliação enviada com sucesso!")).toBeTruthy();
		expect(screen.queryByText("Voucher de recompensa liberado")).toBeNull();
	});

	it("exibe mensagem específica para feedback_already_submitted e mentorship_not_in_progress", async () => {
		mentorshipService.submitMenteeFeedback
			.mockRejectedValueOnce({
				response: { status: 400, data: { error: "feedback_already_submitted" } },
			})
			.mockRejectedValueOnce({
				response: { status: 400, data: { error: "mentorship_not_in_progress" } },
			});

		renderEvaluation();

		fireEvent.press(screen.getByRole("radio", { name: "Avaliação geral: 5 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Ajuda do mentor: 5 estrelas" }));
		fireEvent.press(screen.getByRole("radio", { name: "Meta atingida: 5 estrelas" }));

		fireEvent.press(screen.getByRole("button", { name: "Enviar avaliação" }));
		expect(await screen.findByText("Você já enviou a avaliação desta mentoria.")).toBeTruthy();

		fireEvent.press(screen.getByRole("button", { name: "Enviar avaliação" }));
		expect(
			await screen.findByText(
				"A avaliação só fica disponível depois que o mentor informar que a sessão aconteceu."
			)
		).toBeTruthy();
	});
});
