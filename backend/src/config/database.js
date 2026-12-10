require('dotenv').config();

module.exports = {
  development: {
    use_env_variable: process.env.DATABASE_URL ? 'DATABASE_URL' : undefined,
    dialect: process.env.DATABASE_URL ? 'postgres' : 'sqlite',
    storage: process.env.DATABASE_URL ? undefined : './database.sqlite',
    logging: false
  },
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false
  },
  production: process.env.DATABASE_URL
    ? {
        use_env_variable: 'DATABASE_URL',
        dialect: 'postgres',
        dialectOptions: {
          ssl: {
            require: true,
            rejectUnauthorized: false
          }
        },
        logging: false
      }
    : {
        dialect: 'sqlite',
        storage: process.env.SQLITE_STORAGE || (process.env.VERCEL ? '/tmp/database.sqlite' : './database.sqlite'),
        logging: false
      }
};
