// 納品物の PDF を作る（npm run pdf）。元の Markdown（README・docs/）はそのまま残し、PDF を deliverables/ に書き出す
// 先に、テストケースの一覧（docs/test-cases.md）を、今のテストのコードから作り直す（backend の vitest を実行し、E2E は一覧だけを取る）
// Markdown → HTML（marked。見た目は GitHub と同じ github-markdown-css）→ Playwright のブラウザで PDF に印刷する
// Mermaid の図（構成図・画面遷移図・ER 図）は、ブラウザの中で mermaid が絵にしてから印刷する
// API 仕様は、docs/api/openapi.json から、API ごとの表（パラメーター・本文・応答）と型の一覧を作って印刷する
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { Marked } from "marked";

// Windows では npx が npx.cmd なので、シェルを通して呼ぶ（引数は決まった値だけ）
const isWindows = process.platform === "win32";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const out = join(root, "deliverables");
const work = join(dirname(fileURLToPath(import.meta.url)), ".work");
const modules = join(root, "e2e/node_modules");

// 作る PDF。files を複数書くと、1 つの PDF にまとめる（ファイルごとに改ページ）
const documents = [
	{ name: "01_README", title: "README", files: ["README.md"] },
	{ name: "02_基本設計書", title: "基本設計書", files: ["docs/basic-design.md"] },
	{
		name: "03_画面仕様書",
		title: "画面仕様書",
		files: [
			"docs/screens/README.md",
			"docs/screens/signin.md",
			"docs/screens/signup.md",
			"docs/screens/memos.md",
			"docs/screens/settings.md",
		],
	},
	{ name: "04_構成図", title: "構成図", files: ["docs/architecture.md"] },
	{ name: "05_ER図・テーブル定義", title: "ER 図・テーブル定義", files: ["docs/er.md"] },
	{ name: "07_テスト設計書", title: "テスト設計書", files: ["docs/test-design.md", "docs/test-cases.md"] },
	{ name: "08_技術選定の理由", title: "技術選定の理由", files: ["docs/decisions-summary.md", "docs/decisions.md"] },
	{ name: "09_現行からのブラッシュアップ案", title: "現行からのブラッシュアップ案", files: ["docs/improvements.md"] },
];
const apiDoc = { name: "06_API仕様", title: "API 仕様", file: "docs/api/openapi.json" };

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---- テストケースの一覧を作る ----
const kindOf = (file) => (file.startsWith("routes/") || file === "app.test.ts" ? "API" : "単体");
const testCasesMarkdown = async () => {
	const resultFile = join(work, "vitest.json");
	execFileSync("npx", ["vitest", "run", "--reporter=json", `--outputFile=${resultFile}`], { cwd: join(root, "backend"), stdio: "ignore", shell: isWindows });
	const vitest = JSON.parse(await readFile(resultFile, "utf8"));
	const backend = vitest.testResults
		.map((result) => ({ file: result.name.split("/backend/src/")[1], cases: result.assertionResults.map((test) => [...test.ancestorTitles, test.title].join(" › ")) }))
		.sort((a, b) => kindOf(a.file).localeCompare(kindOf(b.file)) || a.file.localeCompare(b.file));
	const list = JSON.parse(execFileSync("npx", ["playwright", "test", "--list", "--reporter=json"], { cwd: join(root, "e2e"), encoding: "utf8", shell: isWindows }));
	const e2e = [];
	const walk = (suite, titles, file) => {
		for (const child of suite.suites ?? []) walk(child, [...titles, child.title], file);
		for (const spec of suite.specs ?? []) e2e.find((entry) => entry.file === file).cases.push([...titles, spec.title].join(" › "));
	};
	for (const suite of list.suites) {
		e2e.push({ file: suite.title, cases: [] });
		walk(suite, [], suite.title);
	}
	const count = (groups) => groups.reduce((sum, group) => sum + group.cases.length, 0);
	const lines = [
		"# テストケース一覧",
		"",
		"<!-- このファイルは e2e の npm run pdf が、テストのコードから作る。手で直さない -->",
		"",
		`テストのコードから作った一覧（観点は [test-design.md](test-design.md)）。単体・API は ${count(backend)} 件（\`backend/src/\` から）、E2E は ${count(e2e)} 件（\`e2e/tests/\` から）。`,
		"",
	];
	let no = 0;
	for (const [heading, groups, kind] of [["単体・API テスト（vitest）", backend, null], ["E2E テスト（Playwright）", e2e, "E2E"]]) {
		lines.push(`## ${heading}`, "");
		for (const group of groups) {
			lines.push(`### \`${group.file}\`（${kind ?? kindOf(group.file)}・${group.cases.length} 件）`, "", "| No. | テストケース |", "|---|---|");
			for (const name of group.cases) lines.push(`| ${++no} | ${name.replace(/\|/g, "\\|")} |`);
			lines.push("");
		}
	}
	return lines.join("\n");
};

// ---- API 仕様（OpenAPI）を Markdown にする ----
const refName = (ref) => ref.split("/").pop();
const cell = (text) => String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const typeOf = (schema = {}) => {
	if (schema.$ref) return refName(schema.$ref);
	if (schema.anyOf || schema.oneOf) return (schema.anyOf ?? schema.oneOf).map(typeOf).join(" または ");
	const types = [schema.type ?? "object"].flat().filter((type) => type !== "null");
	const nullable = [schema.type].flat().includes("null") || schema.nullable ? "（null 可）" : "";
	if (types[0] === "array") return `${typeOf(schema.items)} の配列${nullable}`;
	return `${types.join("・")}${schema.format ? `（${schema.format}）` : ""}${nullable}`;
};
const rulesOf = (schema = {}) =>
	[
		schema.minLength !== undefined && `${schema.minLength} 文字以上`,
		schema.maxLength !== undefined && `${schema.maxLength} 文字以内`,
		schema.minimum !== undefined && `${schema.minimum} 以上`,
		schema.exclusiveMinimum !== undefined && `${schema.exclusiveMinimum} より大きい`,
		schema.maximum !== undefined && `${schema.maximum} 以下`,
		schema.minItems !== undefined && `${schema.minItems} 件以上`,
		schema.maxItems !== undefined && `${schema.maxItems} 件以内`,
		schema.enum && `${schema.enum.join("・")} のどれか`,
		schema.pattern && `形式 \`${schema.pattern}\``,
		schema.default !== undefined && `初期値 ${JSON.stringify(schema.default)}`,
	]
		.filter(Boolean)
		.join("、");
const propertiesTable = (schema) => {
	const properties = Object.entries(schema.properties ?? {});
	if (properties.length === 0) return `型：${typeOf(schema)}${schema.description ? `。${schema.description}` : ""}\n`;
	const required = new Set(schema.required ?? []);
	return [
		"| 項目 | 型 | 必須 | 制約 | 説明 |",
		"|---|---|---|---|---|",
		...properties.map(
			([name, property]) =>
				`| \`${name}\` | ${cell(typeOf(property))} | ${required.has(name) ? "○" : ""} | ${cell(rulesOf(property))} | ${cell(property.description)} |`,
		),
	].join("\n");
};
const apiMarkdown = (spec) => {
	const lines = [`# ${spec.info.title}（${spec.info.version}）`, "", spec.info.description ?? "", ""];
	lines.push("この PDF は `docs/api/openapi.json`（zod のスキーマから作った API 仕様）から作った。Swagger UI では http://localhost:3001/api-docs で見て試せる。", "");
	lines.push("## 共通", "", "- 認証が「必要」な API は、サインインで発行される Cookie（`token`）を付けて呼ぶ。ない・不正・期限切れなら 401", "- エラーの本文は `ErrorResponse`（`{ message, issues? }`）", "");
	for (const tag of spec.tags ?? []) {
		lines.push(`## ${tag.name}`, "", tag.description ?? "", "");
		for (const [path, operations] of Object.entries(spec.paths)) {
			for (const [method, operation] of Object.entries(operations)) {
				if (!operation.tags?.includes(tag.name)) continue;
				lines.push(`### ${method.toUpperCase()} \`${path}\``, "", `**${operation.summary ?? ""}**`, "");
				if (operation.description) lines.push(operation.description, "");
				lines.push(`- 認証：${operation.security?.length ? "必要" : "不要"}`, "");
				if (operation.parameters?.length) {
					lines.push("パラメーター", "", "| 名前 | 場所 | 型 | 必須 | 制約 | 説明 |", "|---|---|---|---|---|---|");
					for (const parameter of operation.parameters) {
						lines.push(`| \`${parameter.name}\` | ${parameter.in} | ${cell(typeOf(parameter.schema))} | ${parameter.required ? "○" : ""} | ${cell(rulesOf(parameter.schema))} | ${cell(parameter.description ?? parameter.schema?.description)} |`);
					}
					lines.push("");
				}
				const body = operation.requestBody?.content;
				if (body) {
					const [type, { schema }] = Object.entries(body)[0];
					lines.push(`本文（${type}）：${typeOf(schema)}`, "");
				}
				lines.push("応答", "", "| ステータス | 説明 | 本文 |", "|---|---|---|");
				for (const [status, response] of Object.entries(operation.responses)) {
					const content = response.content && Object.entries(response.content)[0];
					lines.push(`| ${status} | ${cell(response.description)} | ${content ? `${cell(typeOf(content[1].schema))}（${content[0]}）` : ""} |`);
				}
				lines.push("");
			}
		}
	}
	lines.push("## 型の一覧", "");
	for (const [name, schema] of Object.entries(spec.components?.schemas ?? {})) {
		lines.push(`### ${name}`, "", schema.description ?? "", "", propertiesTable(schema), "");
	}
	return lines.join("\n");
};

// Mermaid のコードは、mermaid が絵にする要素（<pre class="mermaid">）にする
const marked = new Marked({
	gfm: true,
	renderer: {
		code({ text, lang }) {
			if (lang === "mermaid") return `<pre class="mermaid">${escape(text)}</pre>`;
			return false;
		},
	},
});

// ほかのファイルへのリンクは、GitHub のリポジトリの URL にする
// （相対パスのままだと、PDF に印刷したときに、この PC のファイルの場所（ユーザー名を含む）がリンクに残ってしまうため）
const repositoryUrl = "https://github.com/nakano-r1126/mavs-task-nextjs/blob/main";

// 画像のパスは、Markdown のファイルの場所からの相対パスなので、その場所の file:// の URL にする（画像は PDF に埋め込まれ、パスは残らない）
const toHtml = (markdown, file) => {
	const base = pathToFileURL(join(root, dirname(file)) + "/").href;
	const html = marked.parse(markdown);
	return html
		.replace(/<img src="(?!https?:|data:|file:)([^"]+)"/g, (_, src) => `<img src="${new URL(src, base).href}"`)
		.replace(/<a href="(?!https?:|#|mailto:)([^"]+)"/g, (_, href) => `<a href="${repositoryUrl}/${posix.normalize(posix.join(dirname(file), href))}"`);
};

const page = (title, sections) => `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>${escape(title)}</title>
<link rel="stylesheet" href="${pathToFileURL(join(modules, "github-markdown-css/github-markdown-light.css")).href}">
<style>
	body { margin: 0; }
	.markdown-body { font-family: -apple-system, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif; font-size: 12px; }
	.markdown-body table { display: table; width: 100%; font-size: 11px; }
	.markdown-body table td, .markdown-body table th { word-break: break-word; }
	.markdown-body table th, .markdown-body table td:first-child { white-space: nowrap; word-break: keep-all; }
	.markdown-body img { max-width: 100%; border: 1px solid #d0d7de; }
	.markdown-body pre.mermaid { background: none; text-align: center; }
	.markdown-body pre.mermaid svg { max-width: 100% !important; max-height: 185mm; height: auto; }
	h1, h2, h3, h4 { break-after: avoid; }
	section + section { break-before: page; }
	tr, img, pre.mermaid { break-inside: avoid; }
</style>
<script src="${pathToFileURL(join(modules, "mermaid/dist/mermaid.min.js")).href}"></script>
</head><body><article class="markdown-body">${sections.map((html) => `<section>${html}</section>`).join("\n")}</article>
<script>
	mermaid.initialize({ startOnLoad: false, theme: "default" });
	// 図を描き終えたら（失敗しても）印刷してよい印を立てる。失敗したときは理由を残し、スクリプトを止める
	mermaid
		.run({ querySelector: "pre.mermaid" })
		.catch((error) => { window.mermaidError = String(error); })
		.finally(() => { window.mermaidDone = true; });
</script>
</body></html>`;

const pdfOptions = {
	format: "A4",
	printBackground: true,
	margin: { top: "15mm", bottom: "15mm", left: "12mm", right: "12mm" },
	displayHeaderFooter: true,
	headerTemplate: "<span></span>",
	footerTemplate:
		'<div style="width:100%;font-size:8px;text-align:center;color:#666"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
};

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await mkdir(work, { recursive: true });
await writeFile(join(root, "docs/test-cases.md"), await testCasesMarkdown());
console.log("docs/test-cases.md");
const browser = await chromium.launch();
try {
	const tab = await browser.newPage();
	const print = async (name, title, sections) => {
		const htmlPath = join(work, `${name}.html`);
		await writeFile(htmlPath, page(title, sections));
		await tab.goto(pathToFileURL(htmlPath).href, { waitUntil: "load" });
		await tab.waitForFunction(() => window.mermaidDone === true);
		const error = await tab.evaluate(() => window.mermaidError);
		if (error) throw new Error(`${name} の図を描けませんでした：${error}`);
		await tab.pdf({ path: join(out, `${name}.pdf`), ...pdfOptions });
		console.log(`deliverables/${name}.pdf`);
	};
	for (const doc of documents) {
		const sections = [];
		for (const file of doc.files) sections.push(toHtml(await readFile(join(root, file), "utf8"), file));
		await print(doc.name, doc.title, sections);
	}
	const spec = JSON.parse(await readFile(join(root, apiDoc.file), "utf8"));
	await print(apiDoc.name, apiDoc.title, [marked.parse(apiMarkdown(spec))]);
	// API 仕様の HTML 版（backend の npm run docs:api で作る。ブラウザで開くだけで読める）も一緒に置く
	// PDF とは別に、html/ のフォルダに入れる
	await mkdir(join(out, "html"), { recursive: true });
	await copyFile(join(root, "docs/api/index.html"), join(out, "html", "API仕様.html"));
	console.log("deliverables/html/API仕様.html");
} finally {
	await browser.close();
	await rm(work, { recursive: true, force: true });
}
