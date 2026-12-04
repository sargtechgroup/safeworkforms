import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../../.env') });

async function testConnection() {
  const host = process.env.DB_HOST || 'sargbizsync.com';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'sargbizs_asargeant99';
  const database = process.env.DB_NAME || 'sargbizs_safetydocs';
  const password = process.env.DB_PASSWORD || '';

  console.log(`Connecting to MySQL database...`);
  console.log(`Host: ${host}:${port}`);
  console.log(`User: ${user}`);
  console.log(`Database: ${database}`);
  console.log(`Password length: ${password.length} characters`);

  try {
    const connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      connectTimeout: 8000
    });

    console.log('\n✅ SUCCESS: Successfully connected to remote database on ' + host);
    const [rows] = await connection.query('SELECT DATABASE() as db, VERSION() as version, CURRENT_USER() as user');
    console.log('Server info:', rows[0]);

    // Check existing tables
    const [tables] = await connection.query('SHOW TABLES');
    console.log(`Existing tables in ${database}:`, tables.map(t => Object.values(t)[0]));

    await connection.end();
  } catch (err) {
    console.error('\n❌ Connection Failed:');
    console.error(`Code: ${err.code}`);
    console.error(`Message: ${err.message}`);
    if (err.code === 'ER_ACCESS_DENIED_ERROR') {
      console.log('\nTIP: Access was denied. This means:');
      console.log('1. The password in server/.env is empty or incorrect, OR');
      console.log('2. In cPanel > Remote MySQL, your current IP (192.168.1.92 or public IP) needs to be whitelisted, OR');
      console.log('3. The user sargbizs_asargeant99 needs the GRANT query run.');
    }
  }
}

testConnection();
