import { fireEvent, render, screen } from "@testing-library/react-native";
import { PaperProvider } from "react-native-paper";

import AcompanhamentoMentoriaScreen from "../screens/AcompanhamentoMentoriaScreen";
import { mentorProfileService } from "../services/mentorProfileService";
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

describe("Minhas mentorias — cards separados e resumidos", () => {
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

	it("mantém card único com detalhes completos quando há apenas 1 mentoria", async () => {
		mentorshipService.listMine.mockResolvedValueOnce({
			data: [
				{
					id: "ment-1",
					status: "scheduled",
					mentorId: "mentor-1",
					preferences: { expertise: ["Java"] },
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

		renderTracking();

		expect(await screen.findByText("Duração: 60 min")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Abrir link da reunião" })).toBeTruthy();
		expect(screen.queryByTestId("mentorship-card-ment-1")).toBeNull();
	});

	it("separa em cards individuais resumidos com 2+ mentorias e expande detalhes ao tocar", async () => {
		mentorshipService.listMine.mockResolvedValueOnce({
			data: [
				{
					id: "ment-1",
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
				{
					id: "ment-2",
					status: "completed",
					mentorId: "mentor-2",
					menteeFeedbackSubmitted: true,
					preferences: { expertise: ["UX"] },
				},
			],
		});
		mentorProfileService.getByMentorId.mockResolvedValueOnce({
			data: { miniBio: "Mentor de Java", areas: ["Java"], schedulingLink: "" },
		});

		renderTracking();

		expect(await screen.findByTestId("mentorship-card-ment-1")).toBeTruthy();
		expect(screen.getByTestId("mentorship-card-ment-2")).toBeTruthy();
		expect(screen.getByText("2 mentorias")).toBeTruthy();
		expect(screen.getByText("Sessão: 04/12/2026 às 15:00")).toBeTruthy();
		expect(screen.queryByText("Duração: 60 min")).toBeNull();
		expect(screen.queryByRole("button", { name: "Abrir link da reunião" })).toBeNull();

		fireEvent.press(screen.getAllByText("Mentor atribuído · Toque para ver perfil")[0]);

		expect(await screen.findByText("Duração: 60 min")).toBeTruthy();
		expect(screen.getByRole("button", { name: "Abrir link da reunião" })).toBeTruthy();
		expect(screen.getByText("Mentor de Java")).toBeTruthy();
	});

	it("filtra cards pelos chips Ativas, Concluídas e Todas e exibe estado vazio do filtro", async () => {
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
					status: "matched",
					mentorId: "mentor-2",
					preferences: { expertise: ["Dados"] },
				},
			],
		});

		renderTracking();

		expect(await screen.findByRole("radio", { name: "Todas (2)" })).toBeTruthy();

		fireEvent.press(screen.getByRole("radio", { name: "Ativas (2)" }));
		expect(screen.getByTestId("mentorship-card-ment-1")).toBeTruthy();
		expect(screen.getByTestId("mentorship-card-ment-2")).toBeTruthy();

		fireEvent.press(screen.getByRole("radio", { name: "Concluídas (0)" }));
		expect(screen.getByText("Nenhuma mentoria encontrada neste filtro.")).toBeTruthy();

		fireEvent.press(screen.getByRole("button", { name: "Ver todas" }));
		expect(screen.getByTestId("mentorship-card-ment-1")).toBeTruthy();
		expect(screen.getByTestId("mentorship-card-ment-2")).toBeTruthy();
	});
});
