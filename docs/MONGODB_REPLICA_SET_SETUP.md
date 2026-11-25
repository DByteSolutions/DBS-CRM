# MongoDB Replica-Set Setup & Operations Guide

## Dream Byte Solutions — CRM Management System
**Phase 3 — Step 3.3**

---

## 1. Why a Replica Set Is Required
Multi-document ACID transactions in MongoDB (e.g., Prospect-to-Lead conversion, Quotation-to-Invoice numbering & issuance, Payment allocation, and Role Assignment + Audit logging) require a **replica set** or **sharded cluster** oplog. Standalone `mongod` instances do **not** support multi-document transactions.

The Dream Byte Solutions CRM backend explicitly verifies replica-set topology (`verifyDatabaseTopology`) and **fails closed** (`503 DATABASE_TRANSACTIONS_UNAVAILABLE`) rather than falling back to unsafe sequential writes.

---

## 2. Local Development Setup (macOS / Homebrew MongoDB 8.0+)

### 2.1 Inspect Existing Installation
Before modifying anything, check if MongoDB is already installed and running:
```bash
mongod --version
mongosh --version
pgrep -fl mongod
```

Check if it is already configured as replica set `rs0`:
```bash
mongosh --quiet --eval "printjson(db.hello())"
```
If `setName: 'rs0'` and `isWritablePrimary: true` appear, **no changes are needed**—reuse the existing instance.

### 2.2 Converting a Standalone Instance Safely (If Needed)
1. **Back up existing local databases first:**
   ```bash
   mongodump --out ~/mongodb-backup-$(date +%Y%m%d)
   ```
2. **Edit `/opt/homebrew/etc/mongod.conf` (do NOT delete `dbPath`):**
   ```yaml
   replication:
     replSetName: "rs0"
   ```
3. **Restart MongoDB service:**
   ```bash
   brew services restart mongodb-community
   ```
4. **Initialize the single-member replica set (run once only):**
   ```bash
   mongosh --eval 'rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })'
   ```
5. **Verify primary election:**
   ```bash
   mongosh --eval "rs.status()"
   ```
   Confirm `members[0].stateStr === "PRIMARY"`.

---

## 3. Environment Configuration

### Local Development (`backend/.env`)
```env
MONGODB_URI=mongodb://127.0.0.1:27017/dream_byte_crm_dev?replicaSet=rs0
MONGODB_DATABASE=dream_byte_crm_dev
MONGODB_REPLICA_SET=rs0
MONGODB_SERVER_SELECTION_TIMEOUT_MS=10000
MONGODB_CONNECT_TIMEOUT_MS=10000
MONGODB_MAX_POOL_SIZE=20
MONGODB_REQUIRE_REPLICA_SET=true
```

### Automated Integration Testing
Integration tests connect strictly to the isolated test database `dream_byte_crm_integration_test` and clean up only temporary test collections (`_step33_test_alpha`, `_step33_test_beta`), never touching `dream_byte_crm_dev`.

Run backend tests:
```bash
npm test --workspace=backend
```

### Staging & Production Guidance
- A single-member `rs0` replica set is **for local development and integration testing only**—it provides zero high availability.
- Staging and production must use a **managed 3-node (minimum) MongoDB replica set** with TLS (`tls=true`), SCRAM-SHA-256 authentication, private VPC networking, and automated backups.
- Never commit real credentials or `MONGODB_URI` values with passwords to Git.

---

## 4. Troubleshooting
- **`ServerSelectionError` / `ECONNREFUSED 127.0.0.1:27017`:** Ensure `mongod` is running (`brew services start mongodb-community`).
- **`NotWritablePrimary` after `rs.initiate()`:** Wait 2–3 seconds for primary election, then check `rs.status()`.
- **`DATABASE_TRANSACTIONS_UNAVAILABLE` (`503`):** Verify `mongod.conf` has `replication.replSetName: "rs0"` and `MONGODB_REPLICA_SET` matches `setName`.
