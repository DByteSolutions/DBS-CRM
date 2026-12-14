/**
 * Sync Configuration Script
 * Copies configuration data from development to production database
 * Run this when you want to sync workday templates, roles, and settings
 */

import mongoose from 'mongoose';
import { WorkdayTemplateModel, SystemSettingsModel, HolidayCalendarModel } from './src/models/index.js';
import { RoleModel } from './src/models/access/index.js';

// Database connections
const DEV_URI = process.env.MONGODB_URI || 'mongodb+srv://dbs-crm.tx83pmk.mongodb.net/dream_byte_crm_dev';
const PROD_URI = process.env.MONGODB_PROD_URI || 'mongodb+srv://dbs-crm.tx83pmk.mongodb.net/dream_byte_crm_prod';

async function syncConfiguration() {
  console.log('🔄 Starting configuration sync...');
  console.log(`📍 Development: ${DEV_URI}`);
  console.log(`📍 Production: ${PROD_URI}`);
  
  // Connect to both databases
  const devConn = await mongoose.createConnection(DEV_URI).asPromise();
  const prodConn = await mongoose.createConnection(PROD_URI).asPromise();
  
  try {
    // Get models for both connections
    const DevWorkdayTemplate = devConn.model('WorkdayTemplate', WorkdayTemplateModel.schema);
    const ProdWorkdayTemplate = prodConn.model('WorkdayTemplate', WorkdayTemplateModel.schema);
    
    const DevSystemSettings = devConn.model('SystemSettings', SystemSettingsModel.schema);
    const ProdSystemSettings = prodConn.model('SystemSettings', SystemSettingsModel.schema);
    
    const DevHolidayCalendar = devConn.model('HolidayCalendar', HolidayCalendarModel.schema);
    const ProdHolidayCalendar = prodConn.model('HolidayCalendar', HolidayCalendarModel.schema);
    
    const DevRole = devConn.model('Role', RoleModel.schema);
    const ProdRole = prodConn.model('Role', RoleModel.schema);
    
    // Sync Workday Templates
    console.log('\n📋 Syncing Workday Templates...');
    const devTemplates = await DevWorkdayTemplate.find({ isDeleted: false }).lean();
    console.log(`  Found ${devTemplates.length} templates in development`);
    
    for (const template of devTemplates) {
      const existing = await ProdWorkdayTemplate.findOne({ name: template.name });
      if (existing) {
        await ProdWorkdayTemplate.findByIdAndUpdate(existing._id, {
          ...template,
          _id: existing._id, // Keep production ID
        });
        console.log(`  ✅ Updated: ${template.name}`);
      } else {
        await ProdWorkdayTemplate.create({ ...template, _id: undefined });
        console.log(`  ➕ Created: ${template.name}`);
      }
    }
    
    // Sync System Settings
    console.log('\n⚙️ Syncing System Settings...');
    const devSettings = await DevSystemSettings.findOne({}).lean();
    if (devSettings) {
      const prodSettings = await ProdSystemSettings.findOne({});
      if (prodSettings) {
        await ProdSystemSettings.findByIdAndUpdate(prodSettings._id, {
          ...devSettings,
          _id: prodSettings._id, // Keep production ID
        });
        console.log('  ✅ Updated system settings');
      } else {
        await ProdSystemSettings.create({ ...devSettings, _id: undefined });
        console.log('  ➕ Created system settings');
      }
    }
    
    // Sync Holiday Calendars
    console.log('\n📅 Syncing Holiday Calendars...');
    const devCalendars = await DevHolidayCalendar.find({ isDeleted: false }).lean();
    console.log(`  Found ${devCalendars.length} holiday calendars in development`);
    
    for (const calendar of devCalendars) {
      const existing = await ProdHolidayCalendar.findOne({ name: calendar.name, year: calendar.year });
      if (existing) {
        await ProdHolidayCalendar.findByIdAndUpdate(existing._id, {
          ...calendar,
          _id: existing._id, // Keep production ID
        });
        console.log(`  ✅ Updated: ${calendar.name} (${calendar.year})`);
      } else {
        await ProdHolidayCalendar.create({ ...calendar, _id: undefined });
        console.log(`  ➕ Created: ${calendar.name} (${calendar.year})`);
      }
    }
    
    // Sync Roles (careful - roles might have different IDs)
    console.log('\n👥 Syncing Roles...');
    const devRoles = await DevRole.find({ isDeleted: false }).lean();
    console.log(`  Found ${devRoles.length} roles in development`);
    
    for (const role of devRoles) {
      // Match by code instead of ID to handle different environments
      const existing = await ProdRole.findOne({ code: role.code });
      if (existing) {
        await ProdRole.findByIdAndUpdate(existing._id, {
          ...role,
          _id: existing._id, // Keep production ID
        });
        console.log(`  ✅ Updated: ${role.name} (${role.code})`);
      } else {
        await ProdRole.create({ ...role, _id: undefined });
        console.log(`  ➕ Created: ${role.name} (${role.code})`);
      }
    }
    
    console.log('\n✅ Configuration sync completed successfully!');
    console.log('📊 Summary:');
    console.log(`  - Workday Templates: ${devTemplates.length}`);
    console.log(`  - System Settings: ${devSettings ? 'Synced' : 'Not found'}`);
    console.log(`  - Holiday Calendars: ${devCalendars.length}`);
    console.log(`  - Roles: ${devRoles.length}`);
    
  } catch (error) {
    console.error('❌ Sync failed:', error);
    throw error;
  } finally {
    await devConn.close();
    await prodConn.close();
  }
}

// Run the sync
syncConfiguration()
  .then(() => {
    console.log('\n🎉 Sync completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Sync failed:', error);
    process.exit(1);
  });
