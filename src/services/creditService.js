import { voucherService } from "./api";
import { mentorshipService } from "./mentorshipService";
import {
	countAvailableCredits,
	normalizeMentorships,
	normalizeVoucherList,
} from "../utils/mentorshipRequest";

// Créditos = vouchers resgatados ainda não vinculados a uma mentoria.
export async function fetchCreditSummary() {
	const [vouchersResult, mentorshipsResult] = await Promise.allSettled([
		Promise.resolve().then(() => voucherService.listMine()),
		Promise.resolve().then(() => mentorshipService.listMine()),
	]);

	if (vouchersResult.status === "rejected") {
		throw vouchersResult.reason;
	}

	const vouchers = normalizeVoucherList(vouchersResult.value?.data);
	let mentorships = [];
	if (mentorshipsResult.status === "fulfilled") {
		try {
			mentorships = normalizeMentorships(mentorshipsResult.value?.data);
		} catch {
			mentorships = [];
		}
	}

	return {
		vouchers,
		credits: countAvailableCredits(vouchers, mentorships),
	};
}
