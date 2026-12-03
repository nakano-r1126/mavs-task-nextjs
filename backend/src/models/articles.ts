import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import type { Models } from './index.js';

class Articles extends Model<InferAttributes<Articles>, InferCreationAttributes<Articles>> {
  declare id: CreationOptional<number>;
  declare title: string;
  declare content: string;
  declare author_id: number;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;

  /**
   * Helper method for defining associations.
   * This method is not a part of Sequelize lifecycle.
   * The `models/index` file will call this method automatically.
   */
  static associate(models: Models) {
    // define association here
  }
}

const createModel = (sequelize: Sequelize) => {
  Articles.init(
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      title: DataTypes.STRING,
      // DB に合わせて TEXT / INTEGER にする（init.sql 参照）
      content: DataTypes.TEXT,
      author_id: DataTypes.INTEGER,
      created_at: DataTypes.DATE,
      updated_at: DataTypes.DATE,
    },
    {
      sequelize,
      modelName: 'articles',
      underscored: true,
    }
  );
  return Articles;
};

export { Articles };
export default createModel;
