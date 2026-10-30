export function statusTone(cell) {
    const normalizedCell = cell.toLowerCase();
    if (["critical", "high", "revoked", "failed", "investigate", "blocked"].some((keyword) => normalizedCell.includes(keyword))) {
        return "bg-red-50 text-red-600";
    }
    if (["risk", "attention", "review", "expiring", "warning", "needs"].some((keyword) => normalizedCell.includes(keyword))) {
        return "bg-amber-50 text-amber-600";
    }
    if (["pending", "queued", "rotating", "scheduled"].some((keyword) => normalizedCell.includes(keyword))) {
        return "bg-blue-50 text-blue-600";
    }
    return "bg-emerald-50 text-emerald-600";
}
