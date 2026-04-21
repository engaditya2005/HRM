import mongoose from "mongoose";
import dotenv from "dotenv";
import UserModel from "../app/modules/user/user.model";
import TenantModel from "../app/modules/tenant/tenant.model";
import BranchModel from "../app/modules/branch/branch.model";
import DepartmentModel from "../app/modules/department/department.model";
import DesignationModel from "../app/modules/designation/designation.model";
import ShiftModel from "../app/modules/shift/shift.model";
import EmployeeModel from "../app/modules/employee/employee.model";
import LeaveTypeModel from "../app/modules/leave/leaveType.model";
import LeaveModel from "../app/modules/leave/leave.model";
import EmployeeLeaveBalanceModel from "../app/modules/leave/employeeLeaveBalance.model";

dotenv.config();

const MONGO_URI = process.env.DATABASE_URL;

const SUPER_ADMIN_DATA = {
  name: "Super Admin",
  email: "superadmin@gmail.com",
  password: "Fligo@#1992",
  phone: "7632867948",
};

const TENANT_SEEDS = [
  {
    name: "Fligo HRM Demo",
    code: "FLIGO_DEMO",
    email: "info@fligodemo.com",
    phone: "9876543210",
    address: "Corporate Hub, Bangalore",
    city: "Bangalore",
    state: "Karnataka",
    country: "India",
    pincode: "560001",
  },
  {
    name: "Acme Manufacturing",
    code: "ACME_MFG",
    email: "hello@acmemfg.com",
    phone: "9876543220",
    address: "Industrial Estate, Pune",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    pincode: "411001",
  },
  {
    name: "Zenith Retail",
    code: "ZENITH_RTL",
    email: "contact@zenithretail.com",
    phone: "9876543230",
    address: "Business District, Hyderabad",
    city: "Hyderabad",
    state: "Telangana",
    country: "India",
    pincode: "500001",
  },
] as const;

const resetSuperAdmin = async () => {
  try {
    if (!MONGO_URI) {
      throw new Error("DATABASE_URL not found in .env file");
    }

    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected successfully!\n");

    // Cleanup previous seeded dataset to keep script re-runnable.
    const tenantCodes = TENANT_SEEDS.map((tenant) => tenant.code);
    const existingTenants = await TenantModel.find({ code: { $in: tenantCodes } }).select(
      "_id code"
    );
    if (existingTenants.length > 0) {
      const companyIds = existingTenants.map((tenant) => tenant._id);
      await EmployeeModel.deleteMany({ company: { $in: companyIds } });
      await LeaveModel.deleteMany({ company: { $in: companyIds } });
      await EmployeeLeaveBalanceModel.deleteMany({ company: { $in: companyIds } });
      await LeaveTypeModel.deleteMany({ company: { $in: companyIds } });
      await ShiftModel.deleteMany({ company: { $in: companyIds } });
      await DesignationModel.deleteMany({ company: { $in: companyIds } });
      await DepartmentModel.deleteMany({ company: { $in: companyIds } });
      await BranchModel.deleteMany({ company: { $in: companyIds } });
      await UserModel.deleteMany({ company: { $in: companyIds } });
      await TenantModel.deleteMany({ _id: { $in: companyIds } });
      console.log(`Deleted ${existingTenants.length} existing seeded tenant(s)`);
    }

    const deleted = await UserModel.deleteMany({ role: "SUPER_ADMIN" });
    console.log(`Deleted ${deleted.deletedCount} existing Super Admin(s)`);

    const superAdmin = new UserModel({
      name: SUPER_ADMIN_DATA.name,
      email: SUPER_ADMIN_DATA.email.toLowerCase(),
      password: SUPER_ADMIN_DATA.password,
      phone: SUPER_ADMIN_DATA.phone,
      role: "SUPER_ADMIN",
      isActive: true,
      isDeleted: false,
      permissions: ["ALL"],
    });

    await superAdmin.save();

    let totalBranches = 0;
    let totalDepartments = 0;
    let totalDesignations = 0;
    let totalEmployees = 0;
    let totalShifts = 0;

    for (let i = 0; i < TENANT_SEEDS.length; i += 1) {
      const tenantSeed = TENANT_SEEDS[i];

      const tenant = await TenantModel.create({
        ...tenantSeed,
        createdBy: superAdmin._id,
        isActive: true,
        isDeleted: false,
        employeeCount: 0,
      });

      const [hqBranch, branch2, branch3] = await BranchModel.create([
        {
          name: "Head Office",
          code: "HQ",
          company: tenant._id,
          email: `hq${i + 1}@${tenantSeed.code.toLowerCase()}.com`,
          phone: `98765432${10 + i}`,
          address: `${tenantSeed.city} Head Office`,
          city: tenantSeed.city,
          state: tenantSeed.state,
          country: tenantSeed.country,
          pincode: tenantSeed.pincode,
          latitude: 12.9716 + i,
          longitude: 77.5946 + i,
          radius: 200,
          isHeadOffice: true,
          adminRole: "HR",
          createdBy: superAdmin._id,
        },
        {
          name: "North Branch",
          code: "NORTH",
          company: tenant._id,
          email: `north${i + 1}@${tenantSeed.code.toLowerCase()}.com`,
          phone: `98765432${20 + i}`,
          address: `${tenantSeed.city} North Zone`,
          city: tenantSeed.city,
          state: tenantSeed.state,
          country: tenantSeed.country,
          pincode: tenantSeed.pincode,
          latitude: 13.0827 + i,
          longitude: 80.2707 + i,
          radius: 150,
          isHeadOffice: false,
          adminRole: "JUNIOR_ADMIN",
          createdBy: superAdmin._id,
        },
        {
          name: "South Branch",
          code: "SOUTH",
          company: tenant._id,
          email: `south${i + 1}@${tenantSeed.code.toLowerCase()}.com`,
          phone: `98765432${30 + i}`,
          address: `${tenantSeed.city} South Zone`,
          city: tenantSeed.city,
          state: tenantSeed.state,
          country: tenantSeed.country,
          pincode: tenantSeed.pincode,
          latitude: 11.0168 + i,
          longitude: 76.9558 + i,
          radius: 150,
          isHeadOffice: false,
          adminRole: "JUNIOR_ADMIN",
          createdBy: superAdmin._id,
        },
      ]);

      const [engineeringDept, hrDept, opsDept, financeDept, salesDept] =
        await DepartmentModel.create([
          {
            name: "Engineering",
            code: "ENG",
            company: tenant._id,
            branch: hqBranch._id,
            description: "Software engineering and platform development",
            createdBy: superAdmin._id,
          },
          {
            name: "Human Resources",
            code: "HR",
            company: tenant._id,
            branch: hqBranch._id,
            description: "HR operations and people management",
            createdBy: superAdmin._id,
          },
          {
            name: "Operations",
            code: "OPS",
            company: tenant._id,
            branch: branch2._id,
            description: "Branch operations and execution",
            createdBy: superAdmin._id,
          },
          {
            name: "Finance",
            code: "FIN",
            company: tenant._id,
            branch: branch3._id,
            description: "Finance, accounting and compliance",
            createdBy: superAdmin._id,
          },
          {
            name: "Sales",
            code: "SAL",
            company: tenant._id,
            branch: branch3._id,
            description: "Sales and business development",
            createdBy: superAdmin._id,
          },
        ]);

      const [devDesignation, hrDesignation, opsDesignation, finDesignation, salesDesignation] =
        await DesignationModel.create([
          {
            title: "Software Engineer",
            code: "SE",
            company: tenant._id,
            branch: hqBranch._id,
            department: engineeringDept._id,
            level: 3,
            createdBy: superAdmin._id,
          },
          {
            title: "HR Executive",
            code: "HRE",
            company: tenant._id,
            branch: hqBranch._id,
            department: hrDept._id,
            level: 3,
            createdBy: superAdmin._id,
          },
          {
            title: "Operations Executive",
            code: "OPE",
            company: tenant._id,
            branch: branch2._id,
            department: opsDept._id,
            level: 2,
            createdBy: superAdmin._id,
          },
          {
            title: "Finance Analyst",
            code: "FAN",
            company: tenant._id,
            branch: branch3._id,
            department: financeDept._id,
            level: 3,
            createdBy: superAdmin._id,
          },
          {
            title: "Sales Executive",
            code: "SAE",
            company: tenant._id,
            branch: branch3._id,
            department: salesDept._id,
            level: 2,
            createdBy: superAdmin._id,
          },
        ]);

      const [dayShift, eveningShift] = await ShiftModel.create([
        {
          company: tenant._id,
          branch: hqBranch._id,
          name: "Day Shift",
          code: "DAY",
          description: "Standard day shift",
          startTime: "09:00",
          endTime: "18:00",
          gracePeriodMinutes: 10,
          breakDurationMinutes: 60,
          weeklyOff: ["Sunday"],
          isNightShift: false,
          isDefault: true,
          allowMultiPunch: false,
          type: "Regular",
          earlyCheckInAllowed: 15,
          lateCheckOutAllowed: 15,
          createdBy: superAdmin._id,
        },
        {
          company: tenant._id,
          branch: branch2._id,
          name: "Evening Shift",
          code: "EVENING",
          description: "Support and operations shift",
          startTime: "13:00",
          endTime: "22:00",
          gracePeriodMinutes: 10,
          breakDurationMinutes: 45,
          weeklyOff: ["Sunday"],
          isNightShift: false,
          isDefault: false,
          allowMultiPunch: false,
          type: "Regular",
          earlyCheckInAllowed: 10,
          lateCheckOutAllowed: 10,
          createdBy: superAdmin._id,
        },
      ]);

      await LeaveTypeModel.create([
        {
          company: tenant._id,
          name: "Casual Leave",
          code: "CL",
          totalLeaves: 12,
          description: "General purpose paid leave",
          applicableBranches: [],
          isAllBranches: true,
          status: "Active",
          createdBy: superAdmin._id,
          isDeleted: false,
        },
        {
          company: tenant._id,
          name: "Sick Leave",
          code: "SL",
          totalLeaves: 8,
          description: "Medical and health-related leave",
          applicableBranches: [],
          isAllBranches: true,
          status: "Active",
          createdBy: superAdmin._id,
          isDeleted: false,
        },
        {
          company: tenant._id,
          name: "Earned Leave",
          code: "EL",
          totalLeaves: 15,
          description: "Accrued annual leave",
          applicableBranches: [],
          isAllBranches: true,
          status: "Active",
          createdBy: superAdmin._id,
          isDeleted: false,
        },
      ]);

      await EmployeeModel.create([
        {
          company: tenant._id,
          branch: hqBranch._id,
          employeeId: "EMP001",
          firstName: "Arun",
          lastName: "Kumar",
          email: `arun.kumar+${tenantSeed.code.toLowerCase()}@demo.com`,
          phone: `90000010${i}`,
          department: engineeringDept._id,
          designation: devDesignation._id,
          shift: dayShift._id,
          dateOfJoining: new Date("2024-01-10"),
          joiningDate: new Date("2024-01-10"),
          employmentType: "full-time",
          salary: {
            basic: 40000,
            hra: 15000,
            conveyance: 3000,
            medical: 2000,
            special: 10000,
            gross: 70000,
          },
        },
        {
          company: tenant._id,
          branch: hqBranch._id,
          employeeId: "EMP002",
          firstName: "Priya",
          lastName: "Sharma",
          email: `priya.sharma+${tenantSeed.code.toLowerCase()}@demo.com`,
          phone: `90000020${i}`,
          department: hrDept._id,
          designation: hrDesignation._id,
          shift: dayShift._id,
          dateOfJoining: new Date("2024-02-15"),
          joiningDate: new Date("2024-02-15"),
          employmentType: "full-time",
          salary: {
            basic: 32000,
            hra: 12000,
            conveyance: 2500,
            medical: 1500,
            special: 7000,
            gross: 55000,
          },
        },
        {
          company: tenant._id,
          branch: branch2._id,
          employeeId: "EMP003",
          firstName: "Rahul",
          lastName: "Iyer",
          email: `rahul.iyer+${tenantSeed.code.toLowerCase()}@demo.com`,
          phone: `90000030${i}`,
          department: opsDept._id,
          designation: opsDesignation._id,
          shift: eveningShift._id,
          dateOfJoining: new Date("2024-03-01"),
          joiningDate: new Date("2024-03-01"),
          employmentType: "full-time",
          salary: {
            basic: 28000,
            hra: 10000,
            conveyance: 2000,
            medical: 1200,
            special: 5800,
            gross: 47000,
          },
        },
        {
          company: tenant._id,
          branch: branch3._id,
          employeeId: "EMP004",
          firstName: "Sneha",
          lastName: "Patel",
          email: `sneha.patel+${tenantSeed.code.toLowerCase()}@demo.com`,
          phone: `90000040${i}`,
          department: financeDept._id,
          designation: finDesignation._id,
          shift: dayShift._id,
          dateOfJoining: new Date("2024-04-01"),
          joiningDate: new Date("2024-04-01"),
          employmentType: "full-time",
          salary: {
            basic: 36000,
            hra: 13000,
            conveyance: 2500,
            medical: 1800,
            special: 8700,
            gross: 62000,
          },
        },
        {
          company: tenant._id,
          branch: branch3._id,
          employeeId: "EMP005",
          firstName: "Vikram",
          lastName: "Singh",
          email: `vikram.singh+${tenantSeed.code.toLowerCase()}@demo.com`,
          phone: `90000050${i}`,
          department: salesDept._id,
          designation: salesDesignation._id,
          shift: dayShift._id,
          dateOfJoining: new Date("2024-05-05"),
          joiningDate: new Date("2024-05-05"),
          employmentType: "full-time",
          salary: {
            basic: 30000,
            hra: 11000,
            conveyance: 2200,
            medical: 1500,
            special: 5300,
            gross: 50000,
          },
        },
      ]);

      await TenantModel.updateOne({ _id: tenant._id }, { employeeCount: 5 });

      totalBranches += 3;
      totalDepartments += 5;
      totalDesignations += 5;
      totalShifts += 2;
      totalEmployees += 5;
    }

    console.log("\n================================");
    console.log("   SUPER ADMIN RESET SUCCESSFUL!");
    console.log("================================\n");
    console.log("Email:    ", SUPER_ADMIN_DATA.email);
    console.log("Password: ", SUPER_ADMIN_DATA.password);
    console.log("Name:     ", SUPER_ADMIN_DATA.name);
    console.log("Companies:", TENANT_SEEDS.length);
    console.log("Seeded:   ", `${totalBranches} branches, ${totalDepartments} departments, ${totalDesignations} designations, ${totalShifts} shifts, ${totalEmployees} employees`);
    console.log("\n================================\n");

    process.exit(0);
  } catch (err: any) {
    console.error("\nError:", err.message);
    process.exit(1);
  }
};

resetSuperAdmin();
