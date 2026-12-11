import { api } from "@mentorias/auth";

// Serviço de mentorias do app do mentorado. O `api` já envia o JWT e renova a sessão em 401.
export const mentorshipService = {
	create: preferences => api.post("/mentorships", { preferences }),
	listMine: () => api.get("/mentorships/mentee"),
	confirmSchedule: (mentorshipId, confirmed) =>
		api.post(`/mentorships/${encodeURIComponent(mentorshipId)}/schedule/confirm`, { confirmed }),
	submitMenteeFeedback: (mentorshipId, payload) =>
		api.post(`/mentorships/${encodeURIComponent(mentorshipId)}/feedback/mentee`, payload),
	requestMentorChange: (mentorshipId, reason) =>
		api.post(`/mentorships/${encodeURIComponent(mentorshipId)}/request-change`, {
			changeType: "mentor_change",
			reason,
		}),
};
