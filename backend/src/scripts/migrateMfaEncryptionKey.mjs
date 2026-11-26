import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), 'backend/.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const DEV_SEED = 'dreambyte-crm-local-dev-mfa-key-v1';
const BASE32_REGEX = /^[A-Z2-7]{20,100}$/;

function deriveKey(seedOrKey) {
  return crypto.createHash('sha256').update(seedOrKey).digest();
}

function decryptPayload(payload, key) {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted TOTP payload structure (expected 3 parts).');
  }
  const [ivStr, tagStr, cipherStr] = parts;
  const iv = Buffer.from(ivStr, 'base64url');
  const tag = Buffer.from(tagStr, 'base64url');
  const ciphertext = Buffer.from(cipherStr, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

function encryptSecret(secretBase32, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(secretBase32, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

async function run() {
  const isExecute = process.argv.includes('--execute');
  const mongoUri = process.env.MONGODB_URI;
  const targetDbName = process.env.MONGODB_DATABASE || 'dream_byte_crm_dev';
  const newKeyInput = process.env.NEW_ENCRYPTION_KEY?.trim();

  console.log('--- Dream Byte CRM: MFA Encryption Key Migration ---');
  console.log(`Execution Mode: ${isExecute ? 'LIVE EXECUTION (--execute)' : 'READ-ONLY DRY RUN'}`);
  console.log(`Configured Target Database: "${targetDbName}"`);

  if (!mongoUri) {
    console.error('Error: MONGODB_URI environment variable is required.');
    process.exit(1);
  }

  if (!newKeyInput) {
    console.error('Error: NEW_ENCRYPTION_KEY environment variable is required.');
    process.exit(1);
  }

  if (newKeyInput.length < 16) {
    console.error('Error: NEW_ENCRYPTION_KEY must be at least 16 characters long.');
    process.exit(1);
  }

  if (newKeyInput === DEV_SEED) {
    console.error('Error: NEW_ENCRYPTION_KEY cannot match the development fallback seed.');
    process.exit(1);
  }

  const oldAesKey = deriveKey(DEV_SEED);
  const newAesKey = deriveKey(newKeyInput);

  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();

  try {
    const db = client.db(targetDbName);
    console.log(`Active Connected Database: "${db.databaseName}"`);

    const usersCollection = db.collection('users');

    // Explicitly target the Super Admin with active MFA
    const query = {
      primaryRole: 'SUPER_ADMIN',
      totpEnabled: true,
      totpSecretEncrypted: { $exists: true, $ne: null, $ne: '' },
      isDeleted: false,
    };

    const targetUsers = await usersCollection.find(query).toArray();
    console.log(`Identified ${targetUsers.length} active Super Admin MFA record(s).`);

    if (targetUsers.length === 0) {
      console.log('No Super Admin MFA record requiring migration found. Exiting.');
      return;
    }

    for (const user of targetUsers) {
      console.log(`Processing Super Admin [ID: ${user._id}] (${user.email})`);

      const currentPayload = user.totpSecretEncrypted;

      // 1. Decrypt with original dev fallback key
      let plainSecret;
      try {
        plainSecret = decryptPayload(currentPayload, oldAesKey);
      } catch (err) {
        throw new Error(
          `Decryption with original dev fallback failed for user ${user._id}: ${err.message}`
        );
      }

      if (!BASE32_REGEX.test(plainSecret)) {
        throw new Error(
          `Validation failed: Decrypted secret does not match RFC 6238 Base32 format.`
        );
      }

      // 2. Encrypt with new production key
      const newPayload = encryptSecret(plainSecret, newAesKey);

      // 3. Pre-flight verification: decrypt newly encrypted secret with new key
      const verifiedPlain = decryptPayload(newPayload, newAesKey);
      if (verifiedPlain !== plainSecret) {
        throw new Error(
          `Integrity pre-flight check failed: Decrypted output does not match original secret.`
        );
      }
      console.log(`  [OK] Pre-flight verification passed (Original secret decrypts cleanly, re-encrypts with new key, and validates 100%).`);

      if (isExecute) {
        // Atomic conditional update ensuring record has not mutated concurrently
        const updateResult = await usersCollection.updateOne(
          {
            _id: user._id,
            totpSecretEncrypted: currentPayload, // strictly matches previous ciphertext
          },
          {
            $set: {
              totpSecretEncrypted: newPayload,
              updatedAt: new Date(),
            },
          }
        );

        if (updateResult.matchedCount !== 1 || updateResult.modifiedCount !== 1) {
          throw new Error(
            `Atomic update failed (matched: ${updateResult.matchedCount}, modified: ${updateResult.modifiedCount}). Record may have changed concurrently.`
          );
        }

        // Post-update verification against live database document
        const persisted = await usersCollection.findOne(
          { _id: user._id },
          { projection: { totpSecretEncrypted: 1 } }
        );

        if (!persisted?.totpSecretEncrypted) {
          throw new Error(`Failed to read back updated database record for user ${user._id}.`);
        }

        const postVerified = decryptPayload(persisted.totpSecretEncrypted, newAesKey);
        if (postVerified !== plainSecret) {
          throw new Error(
            `Post-migration validation failed: Database persisted record failed roundtrip test.`
          );
        }

        console.log(`  [OK] Live MongoDB document atomically updated and verified against new key.`);
      } else {
        console.log(`  [DRY RUN] Read-only dry run succeeded. No database modifications performed.`);
      }
    }

    console.log('--- Result ---');
    console.log(`Status: ${isExecute ? 'MIGRATION LIVE RUN COMPLETED SUCCESSFULLY' : 'DRY RUN VERIFIED (SAFE TO EXECUTE)'}`);
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error(`Migration error: ${error.message}`);
  process.exit(1);
});
