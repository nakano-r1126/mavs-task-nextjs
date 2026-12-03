import type { Secret, SignOptions } from 'jsonwebtoken';

const config: { jwt: { secret: Secret; options: SignOptions } } = {
  jwt: {
    secret: 'secret_key_goes_here',
    options: {
      algorithm: 'HS256',
      expiresIn: '10m',
    },
  },
};

export default config;
