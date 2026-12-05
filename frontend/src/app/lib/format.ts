// 日時を「YYYY/MM/DD HH:mm」（日本時間）で表示する
const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});

export const formatDateTime = (iso: string) =>
	dateTimeFormat.format(new Date(iso));

// 本文の 1 行目を、一覧に出す長さに切り詰める
export const firstLine = (text: string, maxLength = 60) => {
	const line = text.split("\n")[0] ?? "";
	return line.length > maxLength ? `${line.slice(0, maxLength)}…` : line;
};
