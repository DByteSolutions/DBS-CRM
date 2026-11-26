import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const mongoUri = process.env.MONGODB_URI;
const expectedDb = process.env.MONGODB_DATABASE || 'dream_byte_crm_dev';
const backupPassphrase = process.env.BACKUP_PASSPHRASE;

if (!mongoUri) {
  console.error('Error: MONGODB_URI is required.');
  process.exit(1);
}

if (!backupPassphrase || backupPassphrase.length < 8) {
  console.error('Error: BACKUP_PASSPHRASE environment variable (min 8 chars) is required to encrypt the backup.');
  process.exit(1);
}

const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 });
await client.connect();

try {
  const db = client.db(expectedDb);
  console.log(`Connected to database: "${db.databaseName}"`);

  // Target super admin
  const user = await db.collection('users').findOne(
    { primaryRole: 'SUPER_ADMIN', isDeleted: false },
    {
      projection: {
        _id: 1,
        email: 1,
        primaryRole: 1,
        totpEnabled: 1,
        totpSecretEncrypted: 1,
        backupCodesHash: 1,
        lastTotpStep: 1,
        status: 1,
      },
    }
  );

  if (!user) {
    throw new Error('Super Admin record not found in targeted database.');
  }

  // Preserve MongoDB BSON types by serializing _id as { $oid: hex }
  const snapshot = {
    metadata: {
      timestamp: new Date().toISOString(),
      database: db.databaseName,
      collection: 'users',
    },
    document: {
      _id: { $oid: user._id.toHexString() },
      email: user.email,
      primaryRole: user.primaryRole,
      totpEnabled: user.totpEnabled,
      totpSecretEncrypted: user.totpSecretEncrypted,
      backupCodesHash: user.backupCodesHash,
      lastTotpStep: user.lastTotpStep,
      status: user.status,
    },
  };

  const plaintextJson = JSON.stringify(snapshot, null, 2);

  // Encrypt backup payload with AES-256-GCM using derived passphrase key
  const salt = crypto.randomBytes(16);
  const key = crypto.pbkdf2Sync(backupPassphrase, salt, 100000, 32, 'sha256');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextJson, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  const backupPackage = {
    version: 1,
    salt: salt.toString('base64url'),
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    data: encrypted.toString('base64url'),
  };

  // Secure backup storage outside git directory or in secure private location
  const backupDir = path.resolve(process.env.HOME || '.', '.dreambyte_secure_backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { mode: 0o700, recursive: true });
  }

  const filename = `mfa_backup_superadmin_${Date.now()}.enc.json`;
  const targetPath = path.join(backupDir, filename);

  fs.writeFileSync(targetPath, JSON.stringify(backupPackage, null, 2), { mode: 0o600 });

  console.log(`[SUCCESS] Encrypted backup created at: ${targetPath}`);
  console.log(`Permissions set to 0600 (restricted to current system user).`);
} finally {
  await client.close();
}
