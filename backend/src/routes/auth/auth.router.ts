import { createApiRouter } from '../apiRouter.js';
import { SigninBody, SigninResponse, SignoutResponse } from '../../schemas/auth.schema.js';
import { UnauthorizedException } from '../../error.exceptions.js';
import UserService from '../../services/users/UserService.js';

const userService = new UserService();

const { router, route } = createApiRouter({
  basePath: '/auth',
  tag: { name: 'auth', description: 'サインイン・サインアウト（トークンの Cookie の発行と削除）' },
});

/**
 * サインイン
 */
route(
  {
    method: 'post',
    path: '/signin',
    summary: 'サインインする',
    description:
      'メールアドレスとパスワードが正しければ、トークンを httpOnly の Cookie で発行し、ログインしたユーザーを返す。トークンの有効期限は 1 時間（ログインが必要な API を呼ぶたびに延びる）',
    request: { body: SigninBody },
    response: SigninResponse,
    responseDescription: 'サインイン成功',
    errors: [401],
    tokenCookie: 'set',
  },
  async ({ body }, { tokenCookie }) => {
    // メールアドレスでユーザーを探し、パスワードを照合する
    const user = await userService.authenticate(body.email, body.password);
    // どちらが違うかは教えない（存在するメールアドレスを探られないようにするため）
    if (!user) throw new UnauthorizedException('メールアドレスまたはパスワードが違います');

    // トークンには、見つかったユーザーの ID を入れる
    tokenCookie.set(user.id);
    return user;
  }
);

/**
 * サインアウト
 */
route(
  {
    method: 'post',
    path: '/signout',
    summary: 'サインアウトする',
    description:
      'トークンの Cookie を消す。有効期限が切れていても消せるよう、ログインしていなくても呼べる（JavaScript からは httpOnly の Cookie を消せないため、この API で消す）',
    request: {},
    response: SignoutResponse,
    tokenCookie: 'clear',
  },
  async (input, { tokenCookie }) => {
    tokenCookie.clear();
    return { message: 'サインアウトしました' };
  }
);

export default router;
