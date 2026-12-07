import { createApiRouter } from '../apiRouter.js';
import {
  ChangePasswordBody,
  CreateUserBody,
  CreateUserResponse,
  UpdateProfileBody,
  UserResponse,
} from '../../schemas/user.schema.js';
import { UnauthorizedException } from '../../error.exceptions.js';
import UserService from '../../services/users/UserService.js';

const userService = new UserService();

const { router, route } = createApiRouter({
  basePath: '/users',
  tag: { name: 'users', description: 'ユーザー' },
});

/**
 * ユーザー登録
 */
route(
  {
    method: 'post',
    path: '/',
    summary: 'ユーザーを登録する',
    description:
      'ユーザーを作り、そのままログインした状態にする（サインインと同じく、トークンを httpOnly の Cookie で発行する）。パスワードは bcrypt のハッシュにして保存する。メールアドレスが登録済みなら 409',
    request: { body: CreateUserBody },
    response: CreateUserResponse,
    status: 201,
    responseDescription: '登録成功',
    errors: [409],
    tokenCookie: 'set',
  },
  async ({ body }, { tokenCookie }) => {
    const user = await userService.createUser(body);
    // 登録したら、もう一度サインインさせずにログインした状態にする
    tokenCookie.set(user.id);
    return user;
  }
);

/**
 * ログイン中のユーザー
 */
route(
  {
    method: 'get',
    path: '/me',
    summary: 'ログイン中のユーザーを取得する',
    description:
      'フロントは httpOnly の Cookie を読めないので、ページを開いたときにこの API でログインしているかを確かめる。ログインしていなければ 401',
    auth: true,
    request: {},
    response: UserResponse,
  },
  async (input, { jwtPayload }) => {
    if (!jwtPayload) throw new UnauthorizedException();
    // トークンは有効でも、ユーザーが消えていればログインしていない扱いにする
    const user = await userService.getUser(jwtPayload.userId);
    if (!user) throw new UnauthorizedException();
    return user;
  }
);

/**
 * ユーザー名の変更（設定ページ。メールアドレスは変えない）
 */
route(
  {
    method: 'put',
    path: '/me',
    summary: 'ログイン中のユーザーの名前を変える',
    description: '変えられるのはトークンのユーザー本人だけ。メールアドレスはサインインに使う ID なので変えない',
    auth: true,
    request: { body: UpdateProfileBody },
    response: UserResponse,
    responseDescription: '変更したユーザー',
  },
  async ({ body }, { jwtPayload }) => {
    if (!jwtPayload) throw new UnauthorizedException();
    return userService.updateProfile(jwtPayload.userId, body);
  }
);

/**
 * パスワードの変更（設定ページ）
 */
route(
  {
    method: 'put',
    path: '/me/password',
    summary: 'ログイン中のユーザーのパスワードを変える',
    description:
      '今のパスワードが正しいときだけ変える。違えば 400（issues の path は body.currentPassword）。新しいパスワードのルールは登録と同じ',
    auth: true,
    request: { body: ChangePasswordBody },
    response: UserResponse,
    responseDescription: 'パスワードを変えたユーザー（パスワードは返さない）',
  },
  async ({ body }, { jwtPayload }) => {
    if (!jwtPayload) throw new UnauthorizedException();
    return userService.changePassword(jwtPayload.userId, body);
  }
);

export default router;
