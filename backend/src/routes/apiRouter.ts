import express from 'express';
import type { Request, RequestHandler, Router } from 'express';
import type { ResponseConfig, ZodContentObject } from '@asteasolutions/zod-to-openapi';
import { z } from '../openapi/zod.js';
import { registry, securitySchemeName, tags, type ApiTag } from '../openapi/registry.js';
import { ErrorResponse } from '../schemas/common.schema.js';
import { BadRequestException } from '../error.exceptions.js';
import authenticate from '../middleware/authenticate.js';
import type { TokenPayload } from '../services/auth/AuthService.js';
import { clearTokenCookie, setTokenCookie } from '../tokenCookie.js';

// リクエストのうち、zod で検証する部分
type RequestSchemas = {
  params?: z.ZodObject;
  query?: z.ZodObject;
  body?: z.ZodType;
};

// ハンドラーが受け取る、検証済みの入力（params・query・body のうち、スキーマを書いたものだけ）
type ValidatedInput<S extends RequestSchemas> = z.output<z.ZodObject<S>>;

// ハンドラーが受け取る、入力以外の情報
type HandlerContext = {
  // 認証済みのユーザー（auth: true のルートだけ入る）
  jwtPayload: TokenPayload | undefined;
  // トークンの Cookie の発行と削除（サインイン・サインアウトで使う）
  // ルーターに res を直接さわらせず、Cookie の設定を tokenCookie.ts の 1 か所にまとめるため、関数で渡す
  tokenCookie: {
    set: (userId: number) => void;
    clear: () => void;
  };
};

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

// 1 つの API の定義。これを元に、Express のルートと OpenAPI の定義を同時に作る
type RouteDefinition<S extends RequestSchemas, R extends z.ZodType> = {
  method: Method;
  // Express の書き方（例：'/:id'）。OpenAPI には '/{id}' に直して載せる
  path: string;
  summary: string;
  description?: string;
  // true にすると authenticate ミドルウェアを通し、ドキュメントにも「認証が必要」と載せる
  auth?: boolean;
  request: S;
  response: R;
  // 成功時のステータス（作成なら 201）
  status?: number;
  responseDescription?: string;
  // 起こりうるエラー（400・401・500 は自動で載せる）
  errors?: number[];
  // トークンの Cookie を発行する（'set'）か消す（'clear'）か。ドキュメントのレスポンスヘッダー（Set-Cookie）に載せる
  // auth: true のルートは authenticate が期限を延ばして発行し直すので、書かなくても 'set' になる
  // 実際の発行と削除は、ハンドラーが tokenCookie.set / clear で行う
  tokenCookie?: 'set' | 'clear';
  // 本文を JSON ではなく、そのままのバイト列（Buffer）で受け取る（画像のアップロード）
  // ここに書いた Content-Type のときだけ Buffer になる。request.body には z.instanceof(Buffer) を書く
  rawBody?: { contentTypes: readonly string[]; maxBytes: number; description: string };
  // JSON ではなく、ファイル（画像など）そのものを返す。ハンドラーは { contentType, data: Buffer } を返す
  file?: { contentTypes: readonly string[]; description: string };
};

// file のルートで、ハンドラーが返すもの
const FileResult = z.object({ contentType: z.string(), data: z.instanceof(Buffer) });

// OpenAPI に載せる、バイト列（ファイル）の形
const binaryContent = (contentTypes: readonly string[]): ZodContentObject =>
  Object.fromEntries(contentTypes.map((type) => [type, { schema: { type: 'string', format: 'binary' } }]));

// ドキュメントに載せる Set-Cookie ヘッダーの説明
const setCookieDescriptions: Record<'set' | 'clear', string> = {
  set: 'トークンを入れた Cookie（`token=...; HttpOnly; SameSite=Lax; Max-Age=3600`。Max-Age は有効期限の秒数で、初期値は 1 時間）。ブラウザが保存し、以降のリクエストに自動で付ける。本文にはトークンを入れない',
  clear: 'トークンの Cookie を消す（`token=; Expires=Thu, 01 Jan 1970 00:00:00 GMT`）',
};

const errorDescriptions: Record<number, string> = {
  400: '入力内容が正しくない',
  401: '認証されていない・トークンが無効',
  403: '許可されていない',
  404: '見つからない（他人のデータを含む）',
  409: 'すでに存在する',
  413: '送ったデータが大きすぎる',
  500: 'サーバーのエラー',
  502: '外部のサービス（YouTube など）から情報を取れなかった',
};

/**
 * ルーターの処理をまとめて引き受ける
 * - 入力（params・query・body）を zod で検証し、型の付いた値をハンドラーに渡す。だめなら 400
 * - ハンドラーの返り値をレスポンスのスキーマで parse し、スキーマにない項目（パスワードなど）を落としてから返す
 * - 例外は errorHandler ミドルウェアに渡す（ルーターに try/catch を書かなくてよい）
 */
export const handle = <S extends RequestSchemas, R extends z.ZodType>(
  definition: Pick<RouteDefinition<S, R>, 'request' | 'response' | 'status' | 'file'>,
  handler: (input: ValidatedInput<S>, context: HandlerContext) => Promise<z.input<R>>
): RequestHandler => {
  const requestSchema = z.object(definition.request);

  return async (req: Request, res, next) => {
    try {
      const parsed = requestSchema.safeParse({ params: req.params, query: req.query, body: req.body });
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }));
        throw new BadRequestException(undefined, issues);
      }

      const result = await handler(parsed.data, {
        jwtPayload: req.jwtPayload,
        tokenCookie: {
          set: (userId) => setTokenCookie(res, userId),
          clear: () => clearTokenCookie(res),
        },
      });
      const body = definition.response.parse(result);
      if (definition.file) {
        const file = FileResult.parse(body);
        res
          .status(definition.status ?? 200)
          // ログインした本人だけが見るものなので、共有のキャッシュ（プロキシなど）には置かせない
          .set('Cache-Control', 'private, max-age=3600')
          // 画面（:3000）の <img> から読めるようにする。helmet の初期値（同じオリジンだけ）を、同じサイトまで広げる
          .set('Cross-Origin-Resource-Policy', 'same-site')
          .type(file.contentType)
          .send(file.data);
        return;
      }
      res.status(definition.status ?? 200).json(body);
    } catch (error) {
      next(error);
    }
  };
};

// '/:id' → '/{id}'
const toOpenApiPath = (path: string) => path.replace(/:(\w+)/g, '{$1}');

/**
 * API 用のルーターを作る。route() で足した API は、Express のルートと OpenAPI の定義の両方に登録される
 * （コードとドキュメントがずれないように、定義を 1 か所にまとめる）
 */
export const createApiRouter = (options: { basePath: string; tag: ApiTag }) => {
  const router: Router = express.Router();
  tags.push(options.tag);

  const route = <S extends RequestSchemas, R extends z.ZodType>(
    definition: RouteDefinition<S, R>,
    handler: (input: ValidatedInput<S>, context: HandlerContext) => Promise<z.input<R>>
  ) => {
    const { method, path, request, response, auth = false } = definition;
    const tokenCookie = definition.tokenCookie ?? (auth ? 'set' : undefined);

    // ドキュメントに載せるエラー
    const errorStatuses = new Set([...(definition.errors ?? []), 400, 500]);
    if (auth) errorStatuses.add(401);
    if (definition.rawBody) errorStatuses.add(413);
    const responses: Record<string, ResponseConfig> = {
      [definition.status ?? 200]: {
        description: definition.file?.description ?? definition.responseDescription ?? '成功',
        headers: tokenCookie
          ? { 'Set-Cookie': { description: setCookieDescriptions[tokenCookie], schema: { type: 'string' } } }
          : undefined,
        content: definition.file ? binaryContent(definition.file.contentTypes) : { 'application/json': { schema: response } },
      },
    };
    for (const status of [...errorStatuses].sort()) {
      responses[status] = {
        description: errorDescriptions[status] ?? 'エラー',
        content: { 'application/json': { schema: ErrorResponse } },
      };
    }

    registry.registerPath({
      method,
      // path が '/' のときは basePath だけにする（'/articles/' ではなく '/articles'）
      path: options.basePath + (path === '/' ? '' : toOpenApiPath(path)),
      tags: [options.tag.name],
      summary: definition.summary,
      description: definition.description,
      security: auth ? [{ [securitySchemeName]: [] }] : undefined,
      request: {
        params: request.params,
        query: request.query,
        body: definition.rawBody
          ? { description: definition.rawBody.description, content: binaryContent(definition.rawBody.contentTypes) }
          : request.body
            ? { content: { 'application/json': { schema: request.body } } }
            : undefined,
      },
      responses,
    });

    const handlers: RequestHandler[] = auth ? [authenticate] : [];
    // そのままのバイト列で受け取る本文は、認証のあとで読む（ログインしていない人の大きな本文を読まないように）
    if (definition.rawBody) {
      handlers.push(express.raw({ type: [...definition.rawBody.contentTypes], limit: definition.rawBody.maxBytes }));
    }
    router[method](path, ...handlers, handle(definition, handler));
  };

  return { router, route };
};
