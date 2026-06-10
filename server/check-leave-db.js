const mongoose = require('mongoose');

async function run() {
  await mongoose.connect('mongodb://localhost:27017/HRM2');
  console.log('Connected to DB');

  const leaveTypes = await mongoose.connection.db.collection('leavetypes').find({ status: 'Active', isDeleted: false }).toArray();
  console.log('Active Leave Types:');
  for (const lt of leaveTypes) {
    console.log(`- Name: ${lt.name}, Code: ${lt.code}, minDaysPerRequest: ${lt.minDaysPerRequest}, _id: ${lt._id}`);
  }

  // Also let's print all leave balances for the employee in the screenshot if we can find them.
  // Wait, let's find the employee named 'abhinav maurya' or 'abhinav'
  const employee = await mongoose.connection.db.collection('employees').findOne({
    $or: [
      { firstName: /abhinav/i },
      { lastName: /maurya/i }
    ]
  });
  if (employee) {
    console.log(`\nFound employee: ${employee.firstName} ${employee.lastName}, ID: ${employee._id}`);
    const balances = await mongoose.connection.db.collection('employeeleavebalances').find({ employee: employee._id }).toArray();
    console.log('Leave Balances:');
    for (const bal of balances) {
      console.log(`- LeaveType: ${bal.leaveType}, remainingLeaves: ${bal.remainingLeaves}, totalLeaves: ${bal.totalLeaves}`);
    }
  } else {
    console.log('\nEmployee not found');
  }

  await mongoose.disconnect();
}

run().catch(console.error);
