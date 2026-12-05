import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app.js';
import { setCookiesOf, tokenCookieOf } from '../../test/auth.js';

// DB を使う UserService はモックにする
const userService = vi.hoisted(() => ({ searchUser: vi.fn(), getUser: vi.fn() }));
vi.mock('../../services/users/UserService.js', () => ({
  default: class {
    searchUser = userService.searchUser;
    getUser = userService.getUser;
  },
}));

const app = createApp();
const sample = { id: 1, name: 'sample', email: 'sample@test.com' };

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
