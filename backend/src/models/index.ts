import { Sequelize } from 'sequelize';
import config from '../config/config.json' with { type: 'json' };
import createUsers from './users.js';
import createArticles from './articles.js';

const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  dialect: 'postgres',
});

const db = {
  Users: createUsers(sequelize),
  Articles: createArticles(sequelize),
  sequelize,
  Sequelize,
};

export default db;
