import type { components } from "./api";

// サイドバーのセクション（バックエンドの OpenAPI から生成した型）。一番上の「メモ」はセクションではなく、sectionId が null のメモの置き場所
export type Section = components["schemas"]["SectionResponse"];

// GET /sections の出力
export type ListSectionsResponse = components["schemas"]["ListSectionsResponse"];
