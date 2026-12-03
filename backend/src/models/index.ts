import { Sequelize } from 'sequelize';
import config from '../config/config.json' with { type: 'json' };
import createUsers from './users.js';
import createArticles from './articles.js';

const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  dialect: 'postgres',
});

const models = {
  Users: createUsers(sequelize),
  Articles: createArticles(sequelize),
};

export type Models = typeof models;

Object.values(models).forEach((model) => {
  model.associate(models);
});

const db = {
  ...models,
  sequelize,
  Sequelize,
};

export default db;
