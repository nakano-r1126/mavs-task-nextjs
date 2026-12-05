import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import AuthService from '../../services/auth/AuthService.js';
import { setCookiesOf } from '../../test/auth.js';

// DB を使う UserService はモックにする（このテストで確かめるのは、HTTP の入出力と Cookie）
const userService = vi.hoisted(() => ({ searchUser: vi.fn(), getUser: vi.fn() }));
vi.mock('../../services/users/UserService.js', () => ({
  default: class {
    searchUser = userService.searchUser;
    getUser = userService.getUser;
  },
}));

const app = createApp();
const sample = { id: 1, name: 'sample', email: 'sample@test.com' };

describe('POST /auth/signin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('成功すると 200 でユーザーを返し、トークンは httpOnly の Cookie で返す（本文には入れない）', async () => {
    userService.searchUser.mockResolvedValue([sample]);

    const response = await request(app)
      .post('/auth/signin')
      .send({ email: 'sample@test.com', password: 'password' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual(sample);
    expect(response.body).not.toHaveProperty('token');

    const [cookie] = setCookiesOf(response.headers);
    expect(cookie).toMatch(/^token=[^;]+;/);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=3600');
    // Cookie のトークンを検証すると、見つかったユーザーの ID が入っている
    const token = cookie.split(';')[0].replace('token=', '');
    expect(new AuthService().checkToken(token)).toEqual({ userId: 1 });
  });

  it('入力したメールアドレスとパスワードでユーザーを探す', async () => {
    userService.searchUser.mockResolvedValue([sample]);
    await request(app).post('/auth/signin').send({ email: 'sample@test.com', password: 'password' });
    expect(userService.searchUser).toHaveBeenCalledWith('', '', 'sample@test.com', 'password');
  });

  it('ユーザーが見つからなければ 401（どちらが違うかは教えない）。Cookie は返さない', async () => {
    userService.searchUser.mockResolvedValue([]);

    const response = await request(app).post('/auth/signin').send({ email: 'sample@test.com', password: 'wrong' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: 'メールアドレスまたはパスワードが違います' });
    expect(setCookiesOf(response.headers)).toEqual([]);
  });

  it('入力の形式が違えば 400 と issues を返し、ユーザーを探さない', async () => {
    const response = await request(app).post('/auth/signin').send({ email: 'sample', password: '' });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([
      { path: 'body.email', message: 'メールアドレスの形式が正しくありません' },
      { path: 'body.password', message: 'パスワードを入力してください' },
    ]);
    expect(userService.searchUser).not.toHaveBeenCalled();
  });

  it('本文が JSON として読めなければ 400', async () => {
    const response = await request(app)
      .post('/auth/signin')
      .set('Content-Type', 'application/json')
      .send('{ email: ');
    expect(response.status).toBe(400);
  });
});

describe('POST /auth/signout', () => {
  it('トークンの Cookie を消す（ログインしていなくても呼べる）', async () => {
    const response = await request(app).post('/auth/signout');

    expect(response.status).toBe(200);
    const [cookie] = setCookiesOf(response.headers);
    expect(cookie).toMatch(/^token=;/);
    expect(cookie).toContain('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });
});
