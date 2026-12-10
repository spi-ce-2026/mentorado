import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";

import AcompanhamentoMentoriaScreen from "../screens/AcompanhamentoMentoriaScreen";
import SolicitarTrocaMentorScreen from "../screens/SolicitarTrocaMentorScreen";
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
		requestMentorChange: jest.fn(),
	},
}));

jest.mock("../services/mentorProfileService", () => ({
	mentorProfileService: {
		getByMentorId: jest.fn(),
	},
}));

describe("Sprint 5 — UC07 Solicitar troca de mentor", () => {
	beforeEach(() => {
		jest.resetAllMocks();
	});

	const renderChangeRequest = (
		params = { mentorshipId: "ment-1", expertise: ["Java"] },
		navigation = { navigate: jest.fn(), goBack: jest.fn() }
	) => {
		render(
			<PaperProvider>
				<SolicitarTrocaMentorScreen route={{ params }} navigation={navigation} />
			</PaperProvider>
		);
		return navigation;
	};

	const renderTracking = (params = {}, navigation = { navigate: jest.fn() }) => {
		render(
			<PaperProvider>
				<AcompanhamentoMentoriaScreen route={{ params }} navigation={navigation} />
			</PaperProvider>
		);
		return navigation;
	};

	it("exibe erro de tamanho mínimo para justificativa curta e não chama o serviço (RN38)", () => {
		renderChangeRequest();

		fireEvent.changeText(screen.getByLabelText("Justificativa da troca de mentor"), "Curta demais");
		fireEvent.press(screen.getByRole("button", { name: "Enviar solicitação" }));

		expect(
			screen.getByText("A justificativa deve ter pelo menos 20 caracteres. Faltam 8.")
		).toBeTruthy();
		expect(mentorshipService.requestMentorChange).not.toHaveBeenCalled();
	});

	it("envia justificativa válida sem espaços extras, exibe sucesso e volta para minhas mentorias", async () => {
		mentorshipService.requestMentorChange.mockResolvedValueOnce({ data: {} });

		const navigation = renderChangeRequest();
		const reason = "Conflito de interesse identificado com o mentor atual.";

		fireEvent.changeText(
			screen.getByLabelText("Justificativa da troca de mentor"),
			`   ${reason}   `
		);
		fireEvent.press(screen.getByRole("button", { name: "Enviar solicitação" }));

		await waitFor(() => {
			expect(mentorshipService.requestMentorChange).toHaveBeenCalledWith("ment-1", reason);
		});

		expect(await screen.findByText("Solicitação enviada!")).toBeTruthy();

		fireEvent.press(screen.getByRole("button", { name: "Voltar para minhas mentorias" }));
		expect(navigation.navigate).toHaveBeenCalledWith(
			"AcompanhamentoMentoria",
			expect.objectContaining({ refreshAt: expect.any(Number) })
		);
	});

	it("exibe mensagem amigável quando a API responde 409", async () => {
		mentorshipService.requestMentorChange.mockRejectedValueOnce({
			response: { status: 409, data: {} },
		});

		renderChangeRequest();

		fireEvent.changeText(
			screen.getByLabelText("Justificativa da troca de mentor"),
			"Conflito de interesse identificado com o mentor atual."
		);
		fireEvent.press(screen.getByRole("button", { name: "Enviar solicitação" }));

		expect(
			await screen.findByText(
				"Esta mentoria não permite mais pedir troca de mentor. Atualize a lista para ver o status atual."
			)
		).toBeTruthy();
	});

	it("exibe alerta quando não há mentorshipId nos parâmetros", () => {
		renderChangeRequest({});

		expect(
			screen.getByText("Mentoria não identificada para a troca de mentor.")
		).toBeTruthy();
	});

	it("mostra Pedir troca de mentor em matched, oculta em completed e exibe aviso em change_requested", async () => {
		mentorshipService.listMine.mockResolvedValueOnce({
			data: [
				{
					id: "ment-1",
					status: "matched",
					mentorId: "mentor-1",
					preferences: { expertise: ["Java"] },
				},
				{
					id: "ment-2",
					status: "completed",
					mentorId: "mentor-2",
					menteeFeedbackSubmitted: true,
					preferences: { expertise: ["Python"] },
				},
				{
					id: "ment-3",
					status: "change_requested",
					mentorId: "mentor-3",
					preferences: { expertise: ["UX"] },
				},
			],
		});

		const navigation = renderTracking();

		const requestButtons = await screen.findAllByRole("button", {
			name: "Pedir troca de mentor",
		});
		expect(requestButtons).toHaveLength(1);
		expect(screen.getByText("Troca de mentor em análise")).toBeTruthy();

		fireEvent.press(requestButtons[0]);
		expect(navigation.navigate).toHaveBeenCalledWith("SolicitarTrocaMentor", {
			mentorshipId: "ment-1",
			expertise: ["Java"],
		});
	});
});
