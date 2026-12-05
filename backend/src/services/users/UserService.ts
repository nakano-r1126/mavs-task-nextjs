import prisma from '../../db/prisma.js';
import { Prisma, type User } from '../../generated/prisma/client.js';
import { ConflictException } from '../../error.exceptions.js';
import type { CreateUserInput, UserData } from '../../schemas/user.schema.js';
import AuthService from '../auth/AuthService.js';

const authService = new AuthService();

// メールアドレスが見つからないときにも照合するための、ダミーのハッシュ
// 見つからないときだけすぐ返すと、返事の速さで「登録されているメールアドレスか」が分かってしまうため、同じだけ時間をかける
const dummyHash = authService.hashPassword('dummy-password-for-timing');

// DB の行を API の形に変える（パスワードは返さない）
const toUserData = (row: User): UserData => ({
  id: row.id,
  name: row.name,
  email: row.email,
});

/**
 * ユーザーのサービス
 */
class UserService {
  /**
   * ID でユーザーを取得する（見つからないときは null）
   */
  async getUser(userId: number): Promise<UserData | null> {
    const row = await prisma.user.findUnique({ where: { id: userId } });
    return row ? toUserData(row) : null;
  }

  /**
   * メールアドレスとパスワードが正しければ、そのユーザーを返す（違えば null）
   * bcrypt のハッシュは毎回変わるので、パスワードを条件に検索はできない。メールアドレスで 1 人を探してから照合する
   */
  async authenticate(email: string, password: string): Promise<UserData | null> {
    const row = await prisma.user.findUnique({ where: { email } });
    const matched = await authService.verifyPassword(password, row?.password ?? (await dummyHash));
    return row && matched ? toUserData(row) : null;
  }

  /**
   * ユーザーを登録する。パスワードは bcrypt のハッシュにして保存する
   * メールアドレスが登録済みなら 409
   */
  async createUser(input: CreateUserInput): Promise<UserData> {
    const password = await authService.hashPassword(input.password);
    try {
      const row = await prisma.user.create({ data: { name: input.name, email: input.email, password } });
      return toUserData(row);
    } catch (error) {
      // 先に「登録済みか」を調べてから作ると、同時に登録されたときにすり抜けるので、
      // DB の UNIQUE 制約に任せ、その違反（P2002）を 409 に変える
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('このメールアドレスはすでに登録されています');
      }
      throw error;
    }
  }
}

export default UserService;
