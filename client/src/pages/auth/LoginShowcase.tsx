import {
  MapPin,
  Fingerprint,
  CalendarCheck2,
  IndianRupee,
  UserCheck,
  BarChart3,
  ShieldCheck,
  LayoutDashboard,
  Clock,
  CalendarOff,
  Wallet,
  Users,
  FileText,
  Settings,
  Bell,
  CheckCircle2,
  Send,
} from "lucide-react";

const TOP_HIGHLIGHTS = [
  {
    icon: MapPin,
    title: "Geotag Attendance",
    subtitle: "Track attendance from anywhere",
  },
  {
    icon: Fingerprint,
    title: "Biometric Integration",
    subtitle: "Seamless integration with devices",
  },
  {
    icon: BarChart3,
    title: "Real-time Insights",
    subtitle: "Data-driven insights for better decisions",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Compliant",
    subtitle: "Enterprise-grade security & privacy",
  },
];

const FEATURE_LIST = [
  {
    icon: MapPin,
    title: "Geotag Attendance",
    description: "Mark attendance from any location with GPS & live tracking.",
  },
  {
    icon: Fingerprint,
    title: "Biometric Integration",
    description: "Integrate with biometric devices for accurate & fraud-free attendance.",
  },
  {
    icon: CalendarCheck2,
    title: "Leave Management",
    description: "Apply, approve & track leaves with ease.",
  },
  {
    icon: IndianRupee,
    title: "Payroll Management",
    description: "Automate payroll processing with accuracy & compliance.",
  },
  {
    icon: UserCheck,
    title: "Employee Self Service",
    description: "Empower your employees to manage their profile, requests & more.",
  },
  {
    icon: BarChart3,
    title: "Reports & Analytics",
    description: "Real-time reports & insights to drive productivity.",
  },
];

const SIDEBAR_ITEMS = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: Clock, label: "Attendance" },
  { icon: CalendarOff, label: "Leave" },
  { icon: Wallet, label: "Payroll" },
  { icon: Users, label: "Employees" },
  { icon: FileText, label: "Reports" },
  { icon: Settings, label: "Settings" },
];

const RECENT_ACTIVITIES = [
  { name: "John Doe", action: "Checked in", time: "09:15 AM", color: "bg-emerald-500" },
  { name: "Neha Sharma", action: "Applied for Leave", time: "10:30 AM", color: "bg-amber-500" },
  { name: "Rohit Verma", action: "Approved Leave", time: "11:45 AM", color: "bg-blue-500" },
  { name: "Payroll for May", action: "Processed Successfully", time: "01:30 PM", color: "bg-indigo-500" },
];

const LoginShowcase = () => {
  return (
    <div className="relative w-full h-full flex flex-col justify-between rounded-2xl overflow-hidden bg-gradient-to-br from-[#f4f8ff] via-[#eef4fc] to-[#e4edf9] border border-slate-200/80 shadow-xl shadow-slate-900/10 select-none">
      {/* Subtle decorative background glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-400/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-16 left-1/3 w-80 h-80 rounded-full bg-indigo-400/10 blur-3xl" />

      {/* Top Row: Brand + 4 Highlight Cards */}
      <div className="relative z-10 px-6 pt-6 xl:px-8 xl:pt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col">
          <img
            src="/adihr-logo.svg"
            alt="AdiHR"
            draggable={false}
            className="h-9 w-auto object-contain object-left"
          />
          <p className="mt-1 text-xs font-medium text-slate-600">
            Simplify HR. Empower People.
          </p>
        </div>

        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 flex-1 max-w-[640px]">
          {TOP_HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl bg-white/85 backdrop-blur-sm border border-slate-200/80 px-3 py-2.5 shadow-sm flex flex-col items-center text-center"
            >
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-1.5">
                <item.icon className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-bold text-slate-800 leading-tight">
                {item.title}
              </p>
              <p className="text-[9.5px] text-slate-500 leading-snug mt-0.5">
                {item.subtitle}
              </p>
            </div>
          ))}
        </div>

        <div className="hidden 2xl:flex w-9 h-9 rounded-full bg-blue-500/10 text-blue-600 items-center justify-center">
          <Send className="w-4 h-4 -rotate-12" />
        </div>
      </div>

      {/* Main Content: Left Feature List + Right Product Mockups */}
      <div className="relative z-10 flex-1 px-6 py-5 xl:px-8 grid grid-cols-12 gap-5 items-center">
        {/* Left Column: Headline & Feature List */}
        <div className="col-span-12 xl:col-span-5 flex flex-col justify-center">
          <h1 className="text-2xl xl:text-[26px] font-extrabold text-slate-900 leading-tight tracking-tight">
            All-in-one HRMS
            <span className="block text-blue-700">for Modern Workplaces</span>
          </h1>
          <p className="mt-2 text-xs xl:text-[13px] text-slate-600 leading-relaxed max-w-sm">
            From attendance to payroll, AdiHR automates your HR processes and empowers your people.
          </p>

          <div className="mt-4 space-y-2.5">
            {FEATURE_LIST.map((feat) => (
              <div key={feat.title} className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/20 mt-0.5">
                  <feat.icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 leading-snug">
                    {feat.title}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {feat.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Dashboard + Mobile App Preview */}
        <div className="col-span-12 xl:col-span-7 relative flex items-center justify-center">
          {/* Desktop Dashboard Frame */}
          <div className="w-full rounded-xl bg-slate-900 p-1.5 shadow-2xl shadow-slate-900/20 border border-slate-700/60">
            <div className="rounded-lg overflow-hidden bg-slate-50 grid grid-cols-12 min-h-[310px]">
              {/* Mini Sidebar */}
              <div className="col-span-3 bg-[#0f2342] text-slate-300 p-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 px-1.5 py-1 mb-3">
                    <div className="w-4 h-4 rounded bg-blue-500 flex items-center justify-center text-[9px] font-bold text-white">
                      A
                    </div>
                    <span className="text-xs font-bold text-white tracking-tight">AdiHR</span>
                  </div>
                  <div className="space-y-1">
                    {SIDEBAR_ITEMS.map((nav) => (
                      <div
                        key={nav.label}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-medium ${
                          nav.active
                            ? "bg-blue-600 text-white"
                            : "text-slate-300/80"
                        }`}
                      >
                        <nav.icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{nav.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mini Dashboard Main */}
              <div className="col-span-9 p-3 space-y-2.5">
                {/* Topbar */}
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <span className="text-xs font-bold text-slate-800">Dashboard</span>
                  <div className="flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-slate-400" />
                    <span className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[9.5px] font-semibold text-slate-700">
                      <span className="w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[8px] flex items-center justify-center">
                        A
                      </span>
                      Admin
                    </span>
                  </div>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-4 gap-2">
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[9px] text-slate-500">Total Employees</p>
                    <p className="text-sm font-extrabold text-slate-900">245</p>
                    <p className="text-[8.5px] text-emerald-600 font-medium">+12 this month</p>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[9px] text-slate-500">Present Today</p>
                    <p className="text-sm font-extrabold text-slate-900">198</p>
                    <p className="text-[8.5px] text-blue-600 font-medium">80.82%</p>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[9px] text-slate-500">On Leave</p>
                    <p className="text-sm font-extrabold text-slate-900">18</p>
                    <p className="text-[8.5px] text-amber-600 font-medium">7.35%</p>
                  </div>
                  <div className="rounded-lg bg-white border border-slate-200/80 p-2">
                    <p className="text-[9px] text-slate-500">Absent</p>
                    <p className="text-sm font-extrabold text-slate-900">29</p>
                    <p className="text-[8.5px] text-rose-500 font-medium">11.84%</p>
                  </div>
                </div>

                {/* Middle Row: Attendance Overview + Recent Activities */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-5 rounded-lg bg-white border border-slate-200/80 p-2.5">
                    <p className="text-[10px] font-bold text-slate-800 mb-2">
                      Attendance Overview
                    </p>
                    <div className="flex items-center gap-2.5">
                      {/* CSS Donut */}
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center shrink-0"
                        style={{
                          background:
                            "conic-gradient(#2563eb 0% 80%, #10b981 80% 91%, #e2e8f0 91% 100%)",
                        }}
                      >
                        <div className="w-10 h-10 rounded-full bg-white flex flex-col items-center justify-center">
                          <span className="text-[9px] font-extrabold text-slate-900 leading-none">
                            90.8%
                          </span>
                          <span className="text-[7px] text-slate-400">Present</span>
                        </div>
                      </div>
                      <div className="space-y-1 text-[8.5px] text-slate-600">
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          <span>Present 198</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>On Leave 18</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                          <span>Absent 29</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-7 rounded-lg bg-white border border-slate-200/80 p-2.5">
                    <p className="text-[10px] font-bold text-slate-800 mb-1.5">
                      Recent Activities
                    </p>
                    <div className="space-y-1.5">
                      {RECENT_ACTIVITIES.map((act) => (
                        <div
                          key={act.name}
                          className="flex items-center justify-between text-[8.5px]"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${act.color}`} />
                            <span className="font-semibold text-slate-700 truncate">
                              {act.name}
                            </span>
                            <span className="text-slate-400 truncate">· {act.action}</span>
                          </div>
                          <span className="text-slate-400 shrink-0 ml-1">{act.time}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Leave Summary + Payroll Summary */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6 rounded-lg bg-white border border-slate-200/80 p-2.5">
                    <p className="text-[10px] font-bold text-slate-800 mb-1.5">
                      Leave Summary
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-[8.5px]">
                      <div className="rounded bg-slate-50 px-2 py-1 flex justify-between">
                        <span className="text-slate-600">Casual</span>
                        <span className="font-bold text-slate-800">12</span>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1 flex justify-between">
                        <span className="text-slate-600">Sick</span>
                        <span className="font-bold text-slate-800">8</span>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1 flex justify-between">
                        <span className="text-slate-600">Earned</span>
                        <span className="font-bold text-slate-800">15</span>
                      </div>
                      <div className="rounded bg-slate-50 px-2 py-1 flex justify-between">
                        <span className="text-slate-600">Maternity</span>
                        <span className="font-bold text-slate-800">3</span>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-6 rounded-lg bg-white border border-slate-200/80 p-2.5">
                    <p className="text-[10px] font-bold text-slate-800 mb-1.5">
                      Payroll Summary
                    </p>
                    <div className="space-y-1 text-[8.5px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Total Employees</span>
                        <span className="font-bold text-slate-800">248</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Gross Payroll</span>
                        <span className="font-bold text-slate-800">₹45,00,000</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Net Payroll</span>
                        <span className="font-bold text-emerald-600">₹34,75,000</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Floating Mobile Attendance Card */}
          <div className="hidden 2xl:flex flex-col w-36 rounded-2xl bg-slate-900 p-1.5 shadow-2xl border border-slate-700 absolute -bottom-4 -right-3">
            <div className="rounded-xl bg-white overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-2.5 py-2 text-white">
                <p className="text-[8px] opacity-80">AdiHR Attendance</p>
                <p className="text-[10px] font-bold leading-tight">Rahul Sharma</p>
              </div>
              <div className="p-2 space-y-1.5">
                <div className="rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-white p-2">
                  <div className="flex items-center gap-1 text-[8px] font-medium">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    <span>Checked In</span>
                  </div>
                  <p className="text-xs font-extrabold mt-0.5">09:15 AM</p>
                </div>
                <div className="rounded-md bg-slate-100 px-2 py-1 text-[8px] text-slate-600 flex items-center gap-1">
                  <MapPin className="w-2.5 h-2.5 text-blue-600 shrink-0" />
                  <span className="truncate">Head Office · Verified</span>
                </div>
                <div className="rounded-md bg-blue-600 text-white text-center py-1 text-[8.5px] font-semibold">
                  Check Out
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Dark Navy Strip */}
      <div className="relative z-10 bg-[#0b1f3b] text-white px-6 py-3 xl:px-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold tracking-wide">
          One Platform. Complete HR Solution.
        </p>
        <p className="text-[11px] text-slate-300">
          Save Time. Reduce Manual Work. Focus on What Matters — Your People.
        </p>
      </div>
    </div>
  );
};

export default LoginShowcase;
