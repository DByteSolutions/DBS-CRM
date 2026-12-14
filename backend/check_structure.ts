import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;

async function checkStructure() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Check employee structure
    const employee = await mongoose.connection.db.collection('employees').findOne({});
    console.log('Employee structure:', JSON.stringify(employee, null, 2));

    // Check user structure
    const user = await mongoose.connection.db.collection('users').findOne({});
    console.log('User structure:', JSON.stringify(user, null, 2));

    // Check if there's a different collection name
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('Collections:', collections.map(c => c.name));

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

checkStructure();
