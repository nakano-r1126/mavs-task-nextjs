import { createApiRouter } from '../apiRouter.js';
import { SigninBody, SigninResponse } from '../../schemas/auth.schema.js';
import { UnauthorizedException } from '../../error.exceptions.js';
import AuthService from '../../services/auth/AuthService.js';
import UserService from '../../services/users/UserService.js';

const userService = new UserService();
const authService = new AuthService();

const { router, route } = createApiRouter({
  basePath: '/auth',
  tag: { name: 'auth', description: 'サインイン（トークンの発行）' },
});

/**
 * サインイン
 */
route(
  {
    method: 'post',
    path: '/signin',
    summary: 'サインインしてトークンを受け取る',
    description: 'メールアドレスとパスワードが正しければ、認証が必要な API で使うトークン（有効期限 10 分）を返す',
    request: { body: SigninBody },
    response: SigninResponse,
    responseDescription: 'サインイン成功',
    errors: [401],
  },
  async ({ body }) => {
    // メールアドレスとパスワードが一致するユーザーを探す
    const users = await userService.searchUser('', '', body.email, body.password);
    // どちらが違うかは教えない（存在するメールアドレスを探られないようにするため）
    if (!users.length) throw new UnauthorizedException('メールアドレスまたはパスワードが違います');

    return { email: body.email, token: authService.createToken(body.email) };
  }
);

export default router;
