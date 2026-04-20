import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Calendar, CalendarCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import type { SVGProps } from 'react';
import { Badge, Card } from '../../components/ui';
import { useApiClient } from '../../hooks/useApiClient';

type EmployeeRosterItem = {
  _id: string;
  rosterDate: string;
  status: 'Scheduled' | 'Week-Off' | 'On-Leave' | 'Holiday';
  shift?: {
    name: string;
    startTime: string;
    endTime: string;
  };
  notes?: string;
};

const EmployeeRoster = () => {
  const api = useApiClient();
  const [isLoading, setIsLoading] = useState(true);
  const [rosterList, setRosterList] = useState<EmployeeRosterItem[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const loadData = useCallback(async (date: Date) => {
    setIsLoading(true);
    try {
      const month = date.getMonth() + 1;
      const year = date.getFullYear();

      const profileRes = await api.get('/employees/me');
      const profile = profileRes.data.data;

      const rosterRes = await api.get(`/rosters/employee/${profile._id}?month=${month}&year=${year}`);
      setRosterList(rosterRes.data.data?.rosters || []);
    } catch {
      toast.error('Failed to load roster data');
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadData(currentMonth);
  }, [currentMonth, loadData]);

  const handlePreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1));
  };

  if (isLoading) {
    return <div className="text-slate-500">Loading your roster...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-primary" />
            My Roster
          </h1>
          <p className="text-slate-500 mt-1 text-sm">View your shifts and off-days assigned by the admin</p>
        </div>

        <div className="flex items-center gap-4 bg-white dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
          <button 
            onClick={handlePreviousMonth}
            className="p-1 px-3 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition-colors"
          >
            Prev
          </button>
          <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100 min-w-[120px] justify-center">
            <Calendar className="w-4 h-4" />
            {format(currentMonth, 'MMMM yyyy')}
          </div>
          <button 
            onClick={handleNextMonth}
            className="p-1 px-3 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300 transition-colors"
          >
            Next
          </button>
        </div>
      </div>

      <Card>
        {rosterList.length === 0 ? (
          <div className="py-12 text-center flex flex-col items-center">
            <CalendarOff className="w-12 h-12 text-slate-300 mb-4" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">No Roster Assigned</h3>
            <p className="text-slate-500 mt-1 max-w-sm mx-auto">
              You haven't been assigned any shifts for {format(currentMonth, 'MMMM yyyy')}.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rosterList.map((item) => (
              <div 
                key={item._id} 
                className="flex flex-col border border-slate-100 dark:border-slate-800 rounded-xl p-4 transition-all hover:shadow-md bg-white dark:bg-slate-800 relative overflow-hidden"
              >
                {item.status === 'Holiday' && <div className="absolute top-0 right-0 w-2 h-full bg-primary" />}
                {item.status === 'Week-Off' && <div className="absolute top-0 right-0 w-2 h-full bg-slate-400" />}

                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex flex-col items-center justify-center text-primary border border-primary/20">
                      <span className="font-bold text-lg leading-tight">{format(new Date(item.rosterDate), 'dd')}</span>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                        {format(new Date(item.rosterDate), 'EEEE')}
                      </p>
                      {item.status === 'Scheduled' && item.shift ? (
                        <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">{item.shift.name}</p>
                      ) : (
                        <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">{item.status}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-auto">
                  {item.status === 'Scheduled' && item.shift ? (
                     <div className="bg-slate-50 dark:bg-slate-800/50 rounded p-2 flex justify-between items-center border border-slate-100 dark:border-slate-700">
                       <p className="text-xs text-slate-500">Timing</p>
                       <p className="text-sm font-bold text-slate-700 dark:text-slate-300">{item.shift.startTime} - {item.shift.endTime}</p>
                     </div>
                  ) : (
                     <Badge variant={item.status === 'Holiday' ? 'primary' : 'warning'} className="w-full justify-center text-xs py-1.5">
                       {item.status.toUpperCase()}
                     </Badge>
                  )}
                  {item.notes && <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">{item.notes}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

// Quick helper
function CalendarOff(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.2 4.2A2 2 0 0 0 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 1.82-1.18" />
      <path d="M21 15.5V6a2 2 0 0 0-2-2H9.5" />
      <path d="M16 2v4" />
      <path d="M3 10h7" />
      <path d="M21 10h-5.5" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  );
}

export default EmployeeRoster;
