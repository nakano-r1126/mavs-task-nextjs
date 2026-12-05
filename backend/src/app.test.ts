import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

const app = createApp();

describe('CORS', () => {
  it('許可したフロント（FRONTEND_ORIGIN）には、Cookie 付きで読んでよいと返す', async () => {
    const response = await request(app).get('/openapi.json').set('Origin', 'http://localhost:3000');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('他のオリジンには、そのオリジンを許可しない（ブラウザがレスポンスを読ませない）', async () => {
    const response = await request(app).get('/openapi.json').set('Origin', 'http://evil.example');

    expect(response.headers['access-control-allow-origin']).not.toBe('http://evil.example');
    expect(response.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('プリフライト（PUT の前の確認）にも、許可したフロントだけを返す', async () => {
    const response = await request(app)
      .options('/articles/1')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'PUT');

    expect(response.status).toBe(204);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });
});

describe('どのルートにも一致しないリクエスト', () => {
  it('404 と { message } を返す', async () => {
    const response = await request(app).get('/not-found');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'GET /not-found はありません' });
  });
});
