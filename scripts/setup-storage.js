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
-- Create bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('attachments', 'attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist to avoid conflict
DROP POLICY IF EXISTS "Public Upload" ON storage.objects;
DROP POLICY IF EXISTS "Public View" ON storage.objects;

-- Create policies for public access
CREATE POLICY "Public Upload" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'attachments');
CREATE POLICY "Public View" ON storage.objects FOR SELECT TO public USING (bucket_id = 'attachments');
`;

async function main() {
  console.log('Setting up storage policies...');
  await client.connect();
  await client.query(sql);
  console.log('Storage bucket and policies configured!');
  await client.end();
}

main().catch(err => {
  console.error('Storage setup failed:', err);
  process.exit(1);
});
