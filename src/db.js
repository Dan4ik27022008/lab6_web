import pgPromise from 'pg-promise';

const pgp = pgPromise();

const db = pgp({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  database: process.env.POSTGRES_DB || 'url_shortener',
  user: process.env.POSTGRES_USER || 'shortener_user',
  password: process.env.POSTGRES_PASSWORD || 'change_me_password',
});

export default db;
