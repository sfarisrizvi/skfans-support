const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env.local');
let databaseUrl = '';

if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  const lines = envContent.split('\n');
  for (const line of lines) {
    if (line.startsWith('DATABASE_URL=')) {
      databaseUrl = line.substring('DATABASE_URL='.length).trim();
      break;
    }
  }
}

if (!databaseUrl) {
  console.error('Error: DATABASE_URL not found');
  process.exit(1);
}

const client = new Client({ connectionString: databaseUrl });

const sql = `
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS warranty_card_number TEXT;
`;

async function main() {
  console.log('Adding warranty_card_number column...');
  await client.connect();
  await client.query(sql);
  console.log('Column successfully added!');
  await client.end();
}

main().catch(err => {
  console.error('Database update failed:', err);
  process.exit(1);
});
