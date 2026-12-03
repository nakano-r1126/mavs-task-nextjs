// import nanoid from 'nanoid';
import type { WhereOptions } from 'sequelize';
import db from '../../models/index.js';
import type { Users } from '../../models/users.js';
import AuthService from '../auth/AuthService.js';

const authService = new AuthService();

// 返却するユーザー情報（パスワードは含めない）
export type UserData = {
  id: number;
  name: string;
  email: string;
};

// クラス
class UserService {
  /**
   * ユーザー情報取得
   * @param ユーザーID
   * @return ユーザー情報（見つからない場合は null）
   */
  async getUser(user_id: number): Promise<UserData | null> {
    // ユーザーIDをキーにユーザー情報を取得する
    const row = await db.Users.findOne({ where: { id: user_id } });
    if (!row) return null;
    // 取得したデータを返却形式に整形して格納し返却する
    const resData: UserData = {
      id: row.id,
      name: row.name,
      email: row.email,
    };
    return resData;
  }
  /**
   * ユーザー情報検索
   * @param 検索条件
   * @return ユーザー情報リスト
   */
  async searchUser(id?: number | '', name?: string, email?: string, password?: string): Promise<UserData[]> {
    const where: WhereOptions<Users> = {};
    // IDが指定されている場合はIDを条件へ追加する
    if (id) {
      where.id = id;
    }
    // 名前が指定されている場合は名前を条件へ追加する
    if (name) {
      where.name = name;
    }
    // メールアドレスが指定されている場合はメールアドレスを条件へ追加する
    if (email) {
      where.email = email;
    }
    // パスワードが指定されている場合はパスワードを条件へ追加する
    if (password) {
      const hash_password = authService.hashSha256(password);
      where.password = hash_password;
    }

    // 検索実行
    const rows = await db.Users.findAll({ where });

    // 取得したデータを返却形式に整形して格納し返却する
    const resDataList: UserData[] = [];
    for (const row of rows) {
      const resData: UserData = {
        id: row.id,
        name: row.name,
        email: row.email,
      };
      // 返却用リストへ格納する
      resDataList.push(resData);
    }

    return resDataList;
  }
}

export default UserService;
