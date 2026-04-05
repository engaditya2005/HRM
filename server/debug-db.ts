import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Attendance from './src/app/modules/attendence/attendance.model';
import Employee from './src/app/modules/employee/employee.model';
import User from './src/app/modules/user/user.model';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/hrm';

async function debugDB() {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to DB');

    const adminUser = await User.findOne({ role: 'BRANCH_ADMIN' });
    if (!adminUser) {
        console.log('No BRANCH_ADMIN found!');
        process.exit(1);
    }
    console.log('ADMIN:', adminUser.name, 'Branch:', adminUser.branch);

    const start = new Date('2026-04-03T18:30:00.000Z'); // Adjust for IST 04-04 00:00
    const end = new Date('2026-04-05T18:29:59.999Z');

    const count = await Attendance.countDocuments({
        date: { $gte: start, $lte: end },
        // branch: adminUser.branch
    });
    console.log('Total Attendance records in date range:', count);

    const matchRecords = await Attendance.find({
        date: { $gte: start, $lte: end },
        branch: adminUser.branch
    }).limit(5);

    console.log('Records matching date AND Admin branch:', matchRecords.length);
    if (matchRecords.length > 0) {
        console.log('Sample Record:', JSON.stringify(matchRecords[0], null, 2));
    } else {
        const anyRecord = await Attendance.findOne({ date: { $gte: start, $lte: end } });
        if (anyRecord) {
            console.log('Non-matching record sample (checking branch field):', JSON.stringify(anyRecord, null, 2));
        }
    }

    process.exit(0);
}

debugDB();
