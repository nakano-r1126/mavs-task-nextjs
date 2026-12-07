import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { BadRequestException, ConflictException } from '../../error.exceptions.js';
import AuthService from '../../services/auth/AuthService.js';
import { setCookiesOf, tokenCookieOf } from '../../test/auth.js';

// DB を使う UserService はモックにする
const userService = vi.hoisted(() => ({
  createUser: vi.fn(),
  getUser: vi.fn(),
  updateProfile: vi.fn(),
  changePassword: vi.fn(),
}));
vi.mock('../../services/users/UserService.js', () => ({
  default: class {
    createUser = userService.createUser;
    getUser = userService.getUser;
    updateProfile = userService.updateProfile;
    changePassword = userService.changePassword;
  },
}));

const app = createApp();
const sample = { id: 1, name: 'sample', email: 'sample@test.com' };

describe('POST /users', () => {
  const body = { name: '  新しい人  ', email: 'new@test.com', password: 'password123' };
  const created = { id: 3, name: '新しい人', email: 'new@test.com' };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('登録すると 201 でユーザーを返し、そのままログインした状態の Cookie を発行する', async () => {
    userService.createUser.mockResolvedValue(created);

    const response = await request(app).post('/users').send(body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual(created);
    // ユーザー名の前後の空白を除き、パスワードはそのままサービスに渡す（ハッシュにするのはサービス）
    expect(userService.createUser).toHaveBeenCalledWith({ name: '新しい人', email: 'new@test.com', password: 'password123' });

    const [cookie] = setCookiesOf(response.headers);
    expect(cookie).toContain('HttpOnly');
    const token = cookie.split(';')[0].replace('token=', '');
    expect(new AuthService().checkToken(token)).toEqual({ userId: 3 });
  });

  it('パスワードなど、スキーマにない項目は返さない', async () => {
    userService.createUser.mockResolvedValue({ ...created, password: 'hash' });

    const response = await request(app).post('/users').send(body);

    expect(response.body).not.toHaveProperty('password');
  });

  it('メールアドレスが登録済みなら 409 で、Cookie は発行しない', async () => {
    userService.createUser.mockRejectedValue(new ConflictException('このメールアドレスはすでに登録されています'));

    const response = await request(app).post('/users').send(body);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ message: 'このメールアドレスはすでに登録されています' });
    expect(setCookiesOf(response.headers)).toEqual([]);
  });

  it('入力の形式が違えば 400 と issues を返し、登録しない', async () => {
    const response = await request(app).post('/users').send({ name: '', email: 'new', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([
      { path: 'body.name', message: 'ユーザー名を入力してください' },
      { path: 'body.email', message: 'メールアドレスの形式が正しくありません' },
      { path: 'body.password', message: 'パスワードは 8 文字以上で入力してください' },
    ]);
    expect(userService.createUser).not.toHaveBeenCalled();
  });
});

describe('GET /users/me', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Cookie がなければ 401', async () => {
    const response = await request(app).get('/users/me');
    expect(response.status).toBe(401);
    expect(userService.getUser).not.toHaveBeenCalled();
  });

  it('Cookie のトークンが不正なら 401', async () => {
    const response = await request(app).get('/users/me').set('Cookie', 'token=invalid');
    expect(response.status).toBe(401);
  });

  it('前の方式（Authorization ヘッダー）では受け付けない', async () => {
    const token = tokenCookieOf(1).replace('token=', '');
    const response = await request(app).get('/users/me').set('Authorization', token);
    expect(response.status).toBe(401);
  });

  it('正しい Cookie なら、トークンのユーザーを返し、期限を延ばした Cookie を発行し直す', async () => {
    userService.getUser.mockResolvedValue(sample);

    const response = await request(app).get('/users/me').set('Cookie', tokenCookieOf(1));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(sample);
    expect(userService.getUser).toHaveBeenCalledWith(1);
    const [cookie] = setCookiesOf(response.headers);
    expect(cookie).toMatch(/^token=[^;]+;/);
    expect(cookie).toContain('Max-Age=3600');
  });

  it('パスワードなど、スキーマにない項目は返さない', async () => {
    userService.getUser.mockResolvedValue({ ...sample, password: 'hash' });

    const response = await request(app).get('/users/me').set('Cookie', tokenCookieOf(1));

    expect(response.body).not.toHaveProperty('password');
  });

  it('トークンが有効でも、ユーザーが消えていれば 401', async () => {
    userService.getUser.mockResolvedValue(null);
    const response = await request(app).get('/users/me').set('Cookie', tokenCookieOf(1));
    expect(response.status).toBe(401);
  });
});

describe('PUT /users/me', () => {
  const profile = { name: '新しい名前' };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Cookie がなければ 401 で、変えない', async () => {
    const response = await request(app).put('/users/me').send(profile);
    expect(response.status).toBe(401);
    expect(userService.updateProfile).not.toHaveBeenCalled();
  });

  it('トークンのユーザー ID と入力をサービスに渡し、変えたユーザーを返す（パスワードは返さない）', async () => {
    userService.updateProfile.mockResolvedValue({ id: 1, ...profile, email: 'sample@test.com', password: 'hash' });

    const response = await request(app)
      .put('/users/me')
      .set('Cookie', tokenCookieOf(1))
      .send({ ...profile, id: 2, email: 'renamed@test.com' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: 1, ...profile, email: 'sample@test.com' });
    // 本文に id やメールアドレスを入れても、変えるのはトークンのユーザーの名前だけ
    expect(userService.updateProfile).toHaveBeenCalledWith(1, profile);
  });

});

describe('PUT /users/me/password', () => {
  const input = { currentPassword: 'password', newPassword: 'newpassword123' };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Cookie がなければ 401 で、変えない', async () => {
    const response = await request(app).put('/users/me/password').send(input);
    expect(response.status).toBe(401);
    expect(userService.changePassword).not.toHaveBeenCalled();
  });

  it('トークンのユーザー ID と入力をサービスに渡し、ユーザーを返す（パスワードは返さない）', async () => {
    userService.changePassword.mockResolvedValue({ ...sample, password: 'hash' });

    const response = await request(app).put('/users/me/password').set('Cookie', tokenCookieOf(1)).send(input);

    expect(response.status).toBe(200);
    expect(response.body).toEqual(sample);
    expect(userService.changePassword).toHaveBeenCalledWith(1, input);
  });

  it('今のパスワードが違えば 400 で、どの項目かを issues で返す（401 にはしない）', async () => {
    const message = '今のパスワードが正しくありません';
    userService.changePassword.mockRejectedValue(
      new BadRequestException(message, [{ path: 'body.currentPassword', message }])
    );

    const response = await request(app).put('/users/me/password').set('Cookie', tokenCookieOf(1)).send(input);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message, issues: [{ path: 'body.currentPassword', message }] });
  });
});
