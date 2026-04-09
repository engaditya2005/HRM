const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'HRM', 'client', 'src', 'pages', 'attendance', 'AttendanceList.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// Fix 1: Filter — show records of hard-deleted (null) employees
content = content.replace(
  `if (typeof a.employee !== 'object' || !a.employee) return false;`,
  `if (typeof a.employee !== 'object' || !a.employee) return true; // show deleted-employee records`
);

// Fix 2: CSV export toRow — fallback name for deleted employees
content = content.replace(
  `const empName = typeof record.employee === 'object' ? \`\${record.employee.firstName} \${record.employee.lastName}\` : 'Unknown';`,
  `const empName = (typeof record.employee === 'object' && record.employee) ? \`\${record.employee.firstName} \${record.employee.lastName}\` : 'Deleted Employee';`
);
content = content.replace(
  `const empCode = typeof record.employee === 'object' ? record.employee.employeeId : '-';`,
  `const empCode = (typeof record.employee === 'object' && record.employee) ? record.employee.employeeId : '-';`
);

// Fix 3: Employee column render — graceful fallback UI for null employee
const oldRender = `      render: (attendance: Attendance) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
            {attendance.employee?.firstName?.charAt(0)}
            {attendance.employee?.lastName?.charAt(0)}
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-slate-100">
              {attendance.employee?.firstName} {attendance.employee?.lastName}
            </p>
            <p className="text-xs text-slate-500">
              {attendance.employee?.employeeId}
            </p>
          </div>
        </div>
      ),`;

const newRender = `      render: (attendance: Attendance) => {
        const emp = attendance.employee;
        const isDeleted = !emp;
        const firstName = emp?.firstName || '';
        const lastName = emp?.lastName || '';
        const initials = isDeleted ? '?' : \`\${firstName.charAt(0)}\${lastName.charAt(0)}\`;
        return (
          <div className="flex items-center gap-3">
            <div
              className={\`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm \${
                isDeleted
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                  : 'bg-primary/10 text-primary'
              }\`}
            >
              {initials}
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">
                {isDeleted ? (
                  <span className="text-slate-400 italic">Deleted Employee</span>
                ) : (
                  \`\${firstName} \${lastName}\`
                )}
              </p>
              <p className="text-xs text-slate-500">
                {isDeleted ? '\u2014' : emp?.employeeId}
              </p>
            </div>
          </div>
        );
      },`;

content = content.replace(oldRender, newRender);

fs.writeFileSync(filePath, content, 'utf8');
console.log('✅ AttendanceList.tsx patched successfully!');
