import { createApiRouter } from '../apiRouter.js';
import { UserResponse } from '../../schemas/user.schema.js';
import { UnauthorizedException } from '../../error.exceptions.js';
import UserService from '../../services/users/UserService.js';

const userService = new UserService();

const { router, route } = createApiRouter({
  basePath: '/users',
  tag: { name: 'users', description: 'ユーザー' },
});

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

export default router;
