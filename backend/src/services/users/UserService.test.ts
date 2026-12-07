import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, UnauthorizedException } from '../../error.exceptions.js';
import AuthService from '../auth/AuthService.js';
import UserService from './UserService.js';

// パスワードの変更は、今のパスワードが正しいときだけできること（セキュリティのルール）を確かめる
// ArticleService・SectionService と同じく例外として、DB は使わず Prisma をモックにする
const user = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn() }));
vi.mock('../../db/prisma.js', () => ({ default: { user } }));

const service = new UserService();
const authService = new AuthService();

beforeEach(() => {
  vi.clearAllMocks();
});

describe('パスワードの変更（changePassword）', () => {
  const input = { currentPassword: 'password', newPassword: 'newpassword123' };

  it('今のパスワードが正しければ、トークンのユーザーのパスワードを、新しいパスワードのハッシュに変える', async () => {
    const row = { id: 1, name: 'sample', email: 'sample@test.com', password: await authService.hashPassword('password') };
    user.findUnique.mockResolvedValue(row);
    user.update.mockImplementation(async ({ data }) => ({ ...row, ...data }));

    expect(await service.changePassword(1, input)).toEqual({ id: 1, name: 'sample', email: 'sample@test.com' });
    expect(user.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
    const [{ where, data }] = user.update.mock.calls[0];
    expect(where).toEqual({ id: 1 });
    // 平文では保存せず、新しいパスワードで照合できるハッシュにする
    expect(data.password).not.toBe('newpassword123');
    expect(await authService.verifyPassword('newpassword123', data.password)).toBe(true);
  });

  it('今のパスワードが違えば 400 で、パスワードを変えない', async () => {
    user.findUnique.mockResolvedValue({ id: 1, password: await authService.hashPassword('password') });

    await expect(service.changePassword(1, { ...input, currentPassword: 'wrong-password' })).rejects.toThrow(
      BadRequestException
    );
    expect(user.update).not.toHaveBeenCalled();
  });

  it('ユーザーが消えていれば 401 で、何も変えない', async () => {
    user.findUnique.mockResolvedValue(null);

    await expect(service.changePassword(1, input)).rejects.toThrow(UnauthorizedException);
    expect(user.update).not.toHaveBeenCalled();
  });
});
