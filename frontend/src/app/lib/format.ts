// 日時を「YYYY/MM/DD HH:mm」（日本時間）で表示する
const dateTimeFormat = new Intl.DateTimeFormat("ja-JP", {
	timeZone: "Asia/Tokyo",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
});

export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

// メモのタイトル。空なら「無題」と表示する（タイトルは空でも保存できる）
export const titleOf = (memo: { title: string }) => memo.title || "無題";
