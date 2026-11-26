import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const mongoUri = process.env.MONGODB_URI;
const expectedDb = process.env.MONGODB_DATABASE || 'dream_byte_crm_dev';
const backupPassphrase = process.env.BACKUP_PASSPHRASE;
const backupFilePath = process.env.BACKUP_FILE_PATH;

if (!mongoUri) {
  console.error('Error: MONGODB_URI is required.');
  process.exit(1);
}

if (!backupPassphrase) {
  console.error('Error: BACKUP_PASSPHRASE is required.');
  process.exit(1);
}

if (!backupFilePath || !fs.existsSync(backupFilePath)) {
  console.error('Error: BACKUP_FILE_PATH must point to a valid backup file.');
  process.exit(1);
}

// Decrypt backup
const backupPackage = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
const salt = Buffer.from(backupPackage.salt, 'base64url');
const iv = Buffer.from(backupPackage.iv, 'base64url');
const tag = Buffer.from(backupPackage.tag, 'base64url');
const cipherData = Buffer.from(backupPackage.data, 'base64url');

const key = crypto.pbkdf2Sync(backupPassphrase, salt, 100000, 32, 'sha256');
const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
decipher.setAuthTag(tag);
const decryptedJson = Buffer.concat([decipher.update(cipherData), decipher.final()]).toString('utf8');
const snapshot = JSON.parse(decryptedJson);

const targetId = new ObjectId(snapshot.document._id.$oid);
const originalSecret = snapshot.document.totpSecretEncrypted;

const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 });
await client.connect();

try {
  const db = client.db(expectedDb);
  console.log(`Connected to database: "${db.databaseName}"`);

  // Conditional atomic update
  const result = await db.collection('users').updateOne(
    {
      _id: targetId,
      // Ensure we are targeting the right record and rolling back from an altered state
      totpSecretEncrypted: { $ne: originalSecret },
    },
    {
      $set: {
        totpSecretEncrypted: originalSecret,
        updatedAt: new Date(),
      },
    }
  );

  console.log(`Matched Count: ${result.matchedCount}, Modified Count: ${result.modifiedCount}`);

  if (result.matchedCount === 0) {
    const current = await db.collection('users').findOne({ _id: targetId });
    if (current && current.totpSecretEncrypted === originalSecret) {
      console.log('[INFO] Record already contains the original secret. No rollback modification required.');
      return;
    }
    throw new Error('Rollback condition failed: Record not found or unexpected state.');
  }

  if (result.modifiedCount !== 1) {
    throw new Error('Rollback failed to modify exactly one record.');
  }

  console.log('[SUCCESS] Rollback completed successfully.');
} finally {
  await client.close();
}
