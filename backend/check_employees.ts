import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('MONGODB_URI not found in environment variables');
  process.exit(1);
}

async function checkEmployeesWithoutAccounts() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    // Get all employees
    const employees = await mongoose.connection.db.collection('employees').find({}).toArray();
    console.log(`Total employees: ${employees.length}`);

    // Get all users to check who has accounts
    const users = await mongoose.connection.db.collection('users').find({}).toArray();
    console.log(`Total users: ${users.length}`);

    // Create a map of employee IDs that have accounts
    const employeesWithAccounts = new Set();
    users.forEach(user => {
      if (user.employeeId) {
        employeesWithAccounts.add(user.employeeId.toString());
      }
    });

    // Find employees without accounts
    const employeesWithoutAccounts = employees.filter(emp => {
      const empId = emp._id.toString();
      return !employeesWithAccounts.has(empId) && emp.employmentStatus === 'Active';
    });

    console.log(`\nEmployees without CRM accounts: ${employeesWithoutAccounts.length}`);
    
    employeesWithoutAccounts.forEach(emp => {
      console.log(`- ${emp.fullName} (${emp.employeeCode}) - ${emp.department} - ${emp.employmentStatus}`);
    });

    // Show all employees with their account status
    console.log('\nAll employees and their account status:');
    employees.forEach(emp => {
      const hasAccount = employeesWithAccounts.has(emp._id.toString());
      console.log(`- ${emp.fullName} (${emp.employeeCode}) - ${emp.department} - ${emp.employmentStatus} - ${hasAccount ? 'HAS ACCOUNT' : 'NO ACCOUNT'}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

checkEmployeesWithoutAccounts();
