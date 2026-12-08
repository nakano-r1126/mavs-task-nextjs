import type { ErrorRequestHandler, RequestHandler } from 'express';
import { BadRequestException, HttpException, NotFoundException } from '../error.exceptions.js';

/**
 * どのルートにも一致しないリクエストを 404 にする
 */
export const notFoundHandler: RequestHandler = (req, res, next) => {
  next(new NotFoundException(`${req.method} ${req.path} はありません`));
};

/**
 * 共通のエラー処理。投げられた例外から、ステータスとレスポンスを決める
 * - HttpException（400・401・404 など）：そのステータスとメッセージを返す
 * - JSON として読めない本文：400
 * - 本文が上限より大きい：413
 * - それ以外（想定外のエラー）：中身は外に出さず 500 を返し、ログに残す
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof BadRequestException) {
    res.status(err.status).json({ message: err.message, issues: err.issues });
    return;
  }
  if (err instanceof HttpException) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  // express.json() が本文を JSON として読めなかったとき
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ message: 'リクエストの本文が JSON として正しくありません' });
    return;
  }

  // express.raw() などが、本文が上限より大きいと判断したとき
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ message: '送ったデータが大きすぎます' });
    return;
  }

  console.error(err);
  res.status(500).json({ message: 'サーバーでエラーが発生しました' });
};
