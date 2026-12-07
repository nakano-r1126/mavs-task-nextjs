// 共通のエラークラス。サービスやルーターで投げると、errorHandler ミドルウェアがステータスとメッセージを返す
export class HttpException extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = new.target.name;
    this.status = status;
  }
}

// 入力チェックで見つかった問題（どの項目が、なぜだめか）
export type ValidationIssue = {
  path: string;
  message: string;
};

// 400 BadRequest
export class BadRequestException extends HttpException {
  readonly issues: ValidationIssue[];

  constructor(message = '入力内容が正しくありません', issues: ValidationIssue[] = []) {
    super(400, message);
    this.issues = issues;
  }
}

// 401 Unauthorized
export class UnauthorizedException extends HttpException {
  constructor(message = '認証が必要です') {
    super(401, message);
  }
}

// 403 Forbidden
export class ForbiddenException extends HttpException {
  constructor(message = 'この操作は許可されていません') {
    super(403, message);
  }
}

// 404 NotFound（他人のデータのときも 404 にする。403 だと「その ID が存在する」ことが分かってしまうため）
export class NotFoundException extends HttpException {
  constructor(message = '見つかりません') {
    super(404, message);
  }
}

// 409 Conflict
export class ConflictException extends HttpException {
  constructor(message = 'すでに存在します') {
    super(409, message);
  }
}

// 502 Bad Gateway（外部のサービス（YouTube）から、正しい返事を受け取れなかった）
export class BadGatewayException extends HttpException {
  constructor(message = '外部のサービスから情報を取れませんでした') {
    super(502, message);
  }
}
