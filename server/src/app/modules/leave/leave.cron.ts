import cron from "node-cron";
import EmployeeLeaveBalance from "./employeeLeaveBalance.model";
import LeaveType from "./leaveType.model";
import LeaveTransaction from "./leaveTransaction.model";
import CompOffRequest from "./compOffRequest.model";

// 1. Monthly Leave Accrual Cron Job
// Runs on the 1st day of every month at 00:00
export const startLeaveCron = () => {
  cron.schedule("0 0 1 * *", async () => {
  console.log("[CRON] Running Monthly Leave Accrual...");
  try {
    const year = new Date().getFullYear();
    // Get all active leave types with monthlyAccrual > 0
    const leaveTypes = await LeaveType.find({
      status: "Active",
      isDeleted: false,
      monthlyAccrual: { $gt: 0 },
    });

    for (const type of leaveTypes) {
      // Find all balances for this leave type for the current year
      const balances = await EmployeeLeaveBalance.find({
        leaveType: type._id,
        year,
      });

      for (const balance of balances) {
        // Accrue leaves
        const accrualAmount = type.monthlyAccrual;
        balance.totalLeaves += accrualAmount;
        balance.remainingLeaves += accrualAmount;
        await balance.save();

        // Log transaction
        await LeaveTransaction.create({
          employee: balance.employee,
          company: balance.company,
          branch: balance.branch,
          leaveType: balance.leaveType,
          transactionType: "Credit",
          amount: accrualAmount,
          balanceAfter: balance.remainingLeaves,
          description: "Monthly Leave Accrual",
          date: new Date(),
        });
      }
    }
    console.log("[CRON] Monthly Leave Accrual Completed.");
  } catch (error) {
    console.error("[CRON] Error in Monthly Leave Accrual:", error);
  }
});

// 2. Year-End Carry Forward Cron Job
// Runs on Jan 1st at 00:05 every year
cron.schedule("5 0 1 1 *", async () => {
  console.log("[CRON] Running Year-End Leave Carry Forward...");
  try {
    const currentYear = new Date().getFullYear();
    const previousYear = currentYear - 1;

    // Get all leave types that allow carry forward
    const leaveTypes = await LeaveType.find({
      status: "Active",
      isDeleted: false,
      carryForward: true,
    });

    for (const type of leaveTypes) {
      // Find all balances from the previous year
      const oldBalances = await EmployeeLeaveBalance.find({
        leaveType: type._id,
        year: previousYear,
      });

      for (const oldBalance of oldBalances) {
        if (oldBalance.remainingLeaves > 0) {
          let carryAmount = oldBalance.remainingLeaves;

          // Apply max carry forward limit if set
          if (type.maxCarryForward !== null && type.maxCarryForward !== undefined) {
            carryAmount = Math.min(carryAmount, type.maxCarryForward);
          }

          // Find or create balance for current year
          const newBalance = await EmployeeLeaveBalance.findOneAndUpdate(
            {
              employee: oldBalance.employee,
              leaveType: type._id,
              year: currentYear,
            },
            {
              $setOnInsert: {
                employee: oldBalance.employee,
                company: oldBalance.company,
                branch: oldBalance.branch,
                leaveType: type._id,
                year: currentYear,
                totalLeaves: type.totalLeaves,
                usedLeaves: 0,
                remainingLeaves: type.totalLeaves,
              },
            },
            { upsert: true, new: true }
          );

          // Add carry amount to new balance
          newBalance.totalLeaves += carryAmount;
          newBalance.remainingLeaves += carryAmount;
          await newBalance.save();

          // Log transaction for carry forward
          await LeaveTransaction.create({
            employee: newBalance.employee,
            company: newBalance.company,
            branch: newBalance.branch,
            leaveType: newBalance.leaveType,
            transactionType: "Adjustment",
            amount: carryAmount,
            balanceAfter: newBalance.remainingLeaves,
            description: `Carry forward from ${previousYear}`,
            date: new Date(),
          });
        }
      }
    }
    console.log("[CRON] Year-End Leave Carry Forward Completed.");
  } catch (error) {
    console.error("[CRON] Error in Year-End Carry Forward:", error);
  }
});

  // 3. Comp-Off Expiry Cron Job
  // Runs every day at 00:10
  cron.schedule("10 0 * * *", async () => {
    console.log("[CRON] Checking for Expired Comp-Off Leaves...");
    try {
      const now = new Date();
      const expiredRequests = await CompOffRequest.find({
        status: "Approved",
        expiryDate: { $lte: now },
        isExpired: { $ne: true }
      });

      for (const req of expiredRequests) {
        const debitAmount = req.duration === "Half-Day" ? 0.5 : 1.0;
        const year = req.workedDate.getFullYear();

        const balance = await EmployeeLeaveBalance.findOne({
          employee: req.employee,
          leaveType: req.leaveType,
          year
        });

        if (balance) {
          balance.totalLeaves = Math.max(0, balance.totalLeaves - debitAmount);
          balance.remainingLeaves = Math.max(0, balance.remainingLeaves - debitAmount);
          await balance.save();

          // Log transaction
          await LeaveTransaction.create({
            employee: req.employee,
            company: req.company,
            branch: req.branch,
            leaveType: req.leaveType,
            transactionType: "Debit",
            amount: debitAmount,
            balanceAfter: balance.remainingLeaves,
            description: `Comp-Off expired (Request approved on ${req.approvedAt ? req.approvedAt.toLocaleDateString() : 'N/A'})`,
            date: new Date(),
          });
        }

        req.isExpired = true;
        await req.save();
        console.log(`[CRON] Expired Comp-Off request ${req._id} for Employee ${req.employee}`);
      }
      console.log("[CRON] Comp-Off Expiry Checks Completed.");
    } catch (error) {
      console.error("[CRON] Error in Comp-Off Expiry Cron:", error);
    }
  });
};
