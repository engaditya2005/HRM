import { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import AppProviders from "./providers/AppProviders";

import DashboardLayout from "./components/layout/DashboardLayout";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import Dashboard from "./pages/dashboard/Dashboard";
import EmployeeList from "./pages/employees/EmployeeList";
import EmployeeForm from "./pages/employees/EmployeeForm";
import EmployeeSelfDashboard from "./pages/employees/EmployeeSelfDashboard";
import AttendanceList from "./pages/attendance/AttendanceList";
import AttendanceReport from "./pages/reports/AttendanceReport";
import MasterAttendanceReport from "./pages/reports/MasterAttendanceReport";
import MusterRollReport from "./pages/reports/MusterRollReport";
import PunchStateReport from "./pages/reports/PunchStateReport";
import LeaveList from "./pages/leave/LeaveList";
import LeaveTypeList from "./pages/leave/LeaveTypeList";
import ShiftList from "./pages/shift/ShiftList";
// import BreakShift from './pages/shift/BreakShift';
import CompanyRoster from "./pages/shift/CompanyRoster";
import EmployeeRoster from "./pages/shift/EmployeeRoster";
import PayrollList from "./pages/payroll/PayrollList";
import PayrollDashboard from "./pages/payroll/PayrollDashboard";
import SalaryStructurePage from "./pages/payroll/SalaryStructure";
import GeneratePayroll from "./pages/payroll/GeneratePayroll";
import PayrollHistory from "./pages/payroll/PayrollHistory";
import PayslipsPage from "./pages/payroll/Payslips";
import ComplianceReports from "./pages/payroll/ComplianceReports";
import MyExpenses from "./pages/expenses/MyExpenses";
import ExpenseManagement from "./pages/expenses/ExpenseManagement";
import DepartmentList from "./pages/organization/DepartmentList";
import DesignationList from "./pages/organization/DesignationList";
import CompanyList from "./pages/organization/CompanyList";
import BranchList from "./pages/organization/BranchList";
import UserList from "./pages/users/UserList";
import AdminAccountList from "./pages/users/AdminAccountList";
import AdminAccessPage from "./pages/admin-access/AdminAccessPage";
import Settings from "./pages/settings/Settings";
import BiometricEnrollment from "./pages/biometric/BiometricEnrollment";
import DeviceManagement from "./pages/biometric/DeviceManagement";
import { APP_ROUTES } from "./constants/routes";
import { ROLES } from "./constants/roles";
import {
  ProtectedRoute,
  PublicOnlyRoute,
  RoleRoute,
  CatchAllRedirect,
} from "./components/utils/AuthGuards";

function App() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem('hrm_appearance');
      const appearance = saved ? JSON.parse(saved) : null;
      const theme = appearance?.theme || 'light';
      const html = document.documentElement;
      
      if (theme === 'dark') {
        html.classList.add('dark');
      } else if (theme === 'light') {
        html.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        html.classList.toggle('dark', prefersDark);
      }
    } catch (e) {
      console.error('Error loading theme:', e);
    }
  }, []);

  return (
    <AppProviders>
      <Router>
        <Routes>
          <Route
            element={
              <PublicOnlyRoute>
                <Outlet />
              </PublicOnlyRoute>
            }
          >
            <Route path={APP_ROUTES.LOGIN} element={<Login />} />
            <Route path={APP_ROUTES.REGISTER} element={<Register />} />
          </Route>

          {/* Auth runs once here; every nested page is behind the same guard */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Outlet />
              </ProtectedRoute>
            }
          >
            <Route element={<DashboardLayout />}>
              <Route
                index
                element={<Navigate to={APP_ROUTES.DASHBOARD} replace />}
              />
              <Route path="dashboard" element={<Dashboard />} />

              <Route
                path="employees"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_VIEW"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <EmployeeList />
                  </RoleRoute>
                }
              />
              <Route
                path="employees/new"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_CREATE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <EmployeeForm />
                  </RoleRoute>
                }
              />
              <Route
                path="employees/:id"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_VIEW", "EMPLOYEE_UPDATE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <EmployeeForm />
                  </RoleRoute>
                }
              />
              <Route
                path="employees/:id/edit"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_UPDATE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <EmployeeForm />
                  </RoleRoute>
                }
              />
              <Route
                path="my-profile"
                element={
                  <RoleRoute roles={[ROLES.EMPLOYEE]}>
                    <EmployeeSelfDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="my-roster"
                element={
                  <RoleRoute roles={[ROLES.EMPLOYEE]}>
                    <EmployeeRoster />
                  </RoleRoute>
                }
              />

              <Route
                path="attendance"
                element={
                  <RoleRoute permissions={["ATTENDANCE_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR, ROLES.EMPLOYEE]}>
                    <AttendanceList />
                  </RoleRoute>
                }
              />
              <Route
                path="reports/attendance"
                element={
                  <RoleRoute permissions={["ATTENDANCE_VIEW"]} roles={[ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <AttendanceReport />
                  </RoleRoute>
                }
              />
              <Route
                path="reports/master-attendance"
                element={
                  <RoleRoute permissions={["ATTENDANCE_VIEW"]} roles={[ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <MasterAttendanceReport />
                  </RoleRoute>
                }
              />
              <Route
                path="reports/punch-state"
                element={
                  <RoleRoute permissions={["ATTENDANCE_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <PunchStateReport />
                  </RoleRoute>
                }
              />
              <Route
                path="reports/muster-roll"
                element={
                  <RoleRoute permissions={["ATTENDANCE_VIEW"]} roles={[ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <MusterRollReport />
                  </RoleRoute>
                }
              />
              <Route
                path="leave"
                element={
                  <RoleRoute permissions={["LEAVE_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR, ROLES.EMPLOYEE]}>
                    <LeaveList />
                  </RoleRoute>
                }
              />
              <Route
                path="leave-types"
                element={
                  <RoleRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <LeaveTypeList />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll"
                element={
                  <RoleRoute permissions={["PAYROLL_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <PayrollList />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/dashboard"
                element={
                  <RoleRoute permissions={["PAYROLL_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <PayrollDashboard />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/salary-structure"
                element={
                  <RoleRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <SalaryStructurePage />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/salary-structure/assign/:employeeId"
                element={
                  <RoleRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <SalaryStructurePage />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/generate"
                element={
                  <RoleRoute permissions={["PAYROLL_GENERATE"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <GeneratePayroll />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/history"
                element={
                  <RoleRoute permissions={["PAYROLL_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <PayrollHistory />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/compliance-reports"
                element={
                  <RoleRoute permissions={["PAYROLL_VIEW"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <ComplianceReports />
                  </RoleRoute>
                }
              />
              <Route
                path="payroll/payslips"
                element={
                  <RoleRoute roles={[ROLES.EMPLOYEE]}>
                    <PayslipsPage />
                  </RoleRoute>
                }
              />

              {/* Expense Management – HR/Admin view */}
              <Route
                path="expenses"
                element={
                  <RoleRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR]}>
                    <ExpenseManagement />
                  </RoleRoute>
                }
              />

              {/* My Expenses – Employee self-service */}
              <Route
                path="my-expenses"
                element={
                  <RoleRoute roles={[ROLES.EMPLOYEE, ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR]}>
                    <MyExpenses />
                  </RoleRoute>
                }
              />

              <Route
                path="shifts"
                element={
                  <RoleRoute
                    permissions={["SHIFT_MANAGE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <ShiftList />
                  </RoleRoute>
                }
              />
              <Route
                path="roster"
                element={
                  <RoleRoute
                    permissions={["SHIFT_MANAGE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <CompanyRoster />
                  </RoleRoute>
                }
              />
              {/* <Route
              path="break-shift"
              element={
                <RoleRoute roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.JUNIOR_ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR]}>
                  <BreakShift />
                </RoleRoute>
              }
            /> */}

              <Route
                path="departments"
                element={
                  <RoleRoute permissions={["DEPARTMENT_MANAGE"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <DepartmentList />
                  </RoleRoute>
                }
              />
              <Route
                path="designations"
                element={
                  <RoleRoute permissions={["DESIGNATION_MANAGE"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.JUNIOR_ADMIN, ROLES.HR]}>
                    <DesignationList />
                  </RoleRoute>
                }
              />

              <Route
                path="companies"
                element={
                  <RoleRoute roles={[ROLES.SUPER_ADMIN]}>
                    <CompanyList />
                  </RoleRoute>
                }
              />
              <Route
                path="branches"
                element={
                  <RoleRoute permissions={["BRANCH_MANAGE"]} roles={[ROLES.SUPER_ADMIN, ROLES.ADMIN]}>
                    <BranchList />
                  </RoleRoute>
                }
              />

              <Route
                path="users"
                element={
                  <RoleRoute
                    permissions={["USER_MANAGE"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.BRANCH_ADMIN,
                    ]}
                  >
                    <UserList />
                  </RoleRoute>
                }
              />

              <Route
                path="biometric-enrollment"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_VIEW"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <BiometricEnrollment />
                  </RoleRoute>
                }
              />
              <Route
                path="biometric-devices"
                element={
                  <RoleRoute
                    permissions={["EMPLOYEE_VIEW"]}
                    roles={[
                      ROLES.SUPER_ADMIN,
                      ROLES.ADMIN,
                      ROLES.BRANCH_ADMIN,
                      ROLES.JUNIOR_ADMIN,
                      ROLES.HR,
                    ]}
                  >
                    <DeviceManagement />
                  </RoleRoute>
                }
              />

              <Route
                path="admin-accounts"
                element={
                  <RoleRoute
                    permissions={["USER_MANAGE"]}
                    roles={[ROLES.ADMIN, ROLES.BRANCH_ADMIN, ROLES.HR]}
                  >
                    <AdminAccountList />
                  </RoleRoute>
                }
              />

              <Route
                path="admin-access"
                element={
                  <RoleRoute permissions={["ROLE_MANAGE"]} roles={[ROLES.ADMIN]}>
                    <AdminAccessPage />
                  </RoleRoute>
                }
              />

              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>

          <Route path="*" element={<CatchAllRedirect />} />
        </Routes>
      </Router>
    </AppProviders>
  );
}

export default App;
