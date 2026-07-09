const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

const TABLE_NAME = 'handoff_ticket';
const ID_COLUMN = 'id';
const ASSIGNED_TO_COLUMN = 'assigned_to';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const content = fs.readFileSync(filePath, 'utf8');

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separatorIndex = trimmed.indexOf('=');

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function loadEnvironment() {
  const cwd = process.cwd();

  [
    path.resolve(cwd, '.development.env'),
    path.resolve(cwd, '.env'),
    path.resolve(cwd, '../../.development.env'),
    path.resolve(cwd, '../../.env'),
  ].forEach(loadEnvFile);
}

function getConfigValue(...keys) {
  for (const key of keys) {
    const value = process.env[key]?.trim();

    if (value) {
      return value;
    }
  }

  return '';
}

function getAssigneeNames(value) {
  return String(value || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

function normalizeAssignees(value) {
  const uniqueNames = new Map();

  for (const name of getAssigneeNames(value)) {
    const key = name.toLocaleLowerCase();

    if (!uniqueNames.has(key)) {
      uniqueNames.set(key, name);
    }
  }

  const names = Array.from(uniqueNames.values());

  return names.length ? names.join(', ') : null;
}

async function main() {
  loadEnvironment();

  const connection = await mysql.createConnection({
    host: getConfigValue('MYSQL_HOST', 'DATABASE_HOST') || 'localhost',
    port: Number(getConfigValue('MYSQL_PORT', 'DATABASE_PORT') || 3306),
    user: getConfigValue('MYSQL_USER', 'DATABASE_USER'),
    password: getConfigValue('MYSQL_PASSWORD', 'DATABASE_PASSWORD'),
    database: getConfigValue('MYSQL_DATABASE', 'DATABASE_NAME'),
  });

  let updatedCount = 0;

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT \`${ID_COLUMN}\`, \`${ASSIGNED_TO_COLUMN}\`
       FROM \`${TABLE_NAME}\`
       WHERE \`${ASSIGNED_TO_COLUMN}\` IS NOT NULL
         AND TRIM(\`${ASSIGNED_TO_COLUMN}\`) <> ''
       FOR UPDATE`,
    );

    for (const row of rows) {
      const currentValue = row[ASSIGNED_TO_COLUMN];
      const nextValue = normalizeAssignees(currentValue);

      if (nextValue === currentValue) {
        continue;
      }

      await connection.execute(
        `UPDATE \`${TABLE_NAME}\`
         SET \`${ASSIGNED_TO_COLUMN}\` = ?
         WHERE \`${ID_COLUMN}\` = ?`,
        [nextValue, row[ID_COLUMN]],
      );
      updatedCount += 1;
    }

    await connection.commit();
    console.log(`Normalized handoff assignees: ${updatedCount} record(s) updated.`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
