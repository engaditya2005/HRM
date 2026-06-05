import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save, User, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Input, Select } from '../../components/ui';
// test change
import { useEmployeeApi, useEmployeeExtendedApi } from '../../hooks/employee/useEmployeeApi';

const employeeSchema = z.object({
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  geofenceEnabled: z.boolean().optional(),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  gender: z.enum(['Male', 'Female', 'Other']),
  joiningDate: z.string().min(1, 'Joining date is required'),
  basicSalary: z.string().min(1, 'Basic salary is required'),
  employmentType: z.enum(['Full-Time', 'Part-Time', 'Contract', 'Intern', 'Probation']),
  department: z.string().optional(),
  designation: z.string().optional(),
  branch: z.string().optional(),
  probationPeriod: z.string().optional(),
});

type EmployeeForm = z.infer<typeof employeeSchema>;

const normalizeGender = (gender?: string): EmployeeForm['gender'] => {
  if (gender === 'Male' || gender === 'Female' || gender === 'Other') {
    return gender;
  }
  if (gender === 'male') return 'Male';
  if (gender === 'female') return 'Female';
  if (gender === 'other') return 'Other';
  return 'Male';
};

const normalizeEmploymentType = (employmentType?: string): EmployeeForm['employmentType'] => {
  if (
    employmentType === 'Full-Time' ||
    employmentType === 'Part-Time' ||
    employmentType === 'Contract' ||
    employmentType === 'Intern' ||
    employmentType === 'Probation'
  ) {
    return employmentType;
  }
  if (employmentType === 'full-time') return 'Full-Time';
  if (employmentType === 'part-time') return 'Part-Time';
  if (employmentType === 'contract') return 'Contract';
  if (employmentType === 'intern') return 'Intern';
  return 'Full-Time';
};

const EmployeeFormPage = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const isEditing = Boolean(id);
  const isEditRoute = location.pathname.endsWith('/edit');
  const isViewMode = isEditing && !isEditRoute;
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState<{ value: string; label: string }[]>([]);
  const [designations, setDesignations] = useState<{ value: string; label: string }[]>([]);
  const [branches, setBranches] = useState<{ value: string; label: string }[]>([]);
  const { departmentsDropdownQuery, designationsDropdownQuery } = useEmployeeApi(
    { page: 1, limit: 1 },
    { dropdownsEnabled: true },
  );
  const { branchesDropdownQuery, employeeByIdQuery, createEmployeeMutation, updateEmployeeMutation } =
    useEmployeeExtendedApi({
      dropdownsEnabled: true,
      employeeId: isEditing ? id : undefined,
    });

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<EmployeeForm>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      employmentType: 'Full-Time',
      gender: 'Male',
      geofenceEnabled: true,
      probationPeriod: '3 months',
    },
  });

  useEffect(() => {
    setDepartments(departmentsDropdownQuery.data ?? []);
  }, [departmentsDropdownQuery.data]);

  useEffect(() => {
    setDesignations(designationsDropdownQuery.data ?? []);
  }, [designationsDropdownQuery.data]);

  useEffect(() => {
    setBranches(branchesDropdownQuery.data ?? []);
  }, [branchesDropdownQuery.data]);

  useEffect(() => {
    if (!isEditing) return;
    if (employeeByIdQuery.isError) {
      toast.error('Failed to fetch employee details');
      navigate('/employees');
      return;
    }
    const employee = employeeByIdQuery.data;
    if (!employee) return;
    const geofenceEnabled =
      (employee as { geofenceEnabled?: boolean }).geofenceEnabled ?? true;
    const getEntityId = (value: unknown): string | undefined => {
      if (typeof value === 'string') return value;
      if (value && typeof value === 'object' && '_id' in value) {
        const id = (value as { _id?: unknown })._id;
        return typeof id === 'string' ? id : undefined;
      }
      return undefined;
    };

    reset({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      phone: employee.phone,
      gender: normalizeGender(employee.gender),
      joiningDate: employee.joiningDate?.split('T')[0],
      basicSalary: employee.basicSalary?.toString(),
      employmentType: normalizeEmploymentType(employee.employmentType),
      department: getEntityId(employee.department),
      designation: getEntityId(employee.designation),
      branch: getEntityId(employee.branch),
      geofenceEnabled,
      probationPeriod: (employee as any).probationPeriod || '3 months',
    });
  }, [employeeByIdQuery.data, employeeByIdQuery.isError, isEditing, navigate, reset]);

  const onSubmit = async (data: EmployeeForm) => {
    if (isViewMode) {
      return;
    }
    setIsLoading(true);
    try {
      const payload = {
        ...data,
        basicSalary: parseFloat(data.basicSalary),
      };

      if (isEditing) {
        await updateEmployeeMutation.mutateAsync({
          employeeId: id as string,
          body: payload,
        });
        toast.success('Employee updated successfully');
      } else {
        await createEmployeeMutation.mutateAsync(payload);
        toast.success('Employee created successfully');
      }
      navigate('/employees');
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } };
      toast.error(err.response?.data?.message || 'Failed to save employee');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6 px-1 sm:px-2">
      {/* Header */}
      <div className="flex items-center gap-4 animate-fadeIn">
        <button
          onClick={() => navigate('/employees')}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {isViewMode ? 'View Employee' : isEditing ? 'Edit Employee' : 'Add New Employee'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isViewMode
              ? 'View employee information'
              : isEditing
                ? 'Update employee information'
                : 'Fill in the details to create a new employee'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-3xl mx-auto space-y-6">
        {/* Personal Information */}
        <Card className="animate-fadeIn" style={{ animationDelay: '100ms' }}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Personal Information
              </h2>
              <p className="text-sm text-slate-500 font-medium">
                Basic details about the employee
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <Input
              label="First Name"
              placeholder="Enter first name"
              error={errors.firstName?.message}
              disabled={isViewMode}
              {...register('firstName')}
            />
            <Input
              label="Last Name"
              placeholder="Enter last name"
              error={errors.lastName?.message}
              disabled={isViewMode}
              {...register('lastName')}
            />
            <Input
              label="Email"
              type="email"
              placeholder="Enter email address"
              error={errors.email?.message}
              disabled={isViewMode}
              {...register('email')}
            />
            <Input
              label="Phone"
              placeholder="Enter phone number"
              error={errors.phone?.message}
              disabled={isViewMode}
              {...register('phone')}
            />
            <Select
              label="Gender"
              options={[
                { value: 'Male', label: 'Male' },
                { value: 'Female', label: 'Female' },
                { value: 'Other', label: 'Other' },
              ]}
              error={errors.gender?.message}
              disabled={isViewMode}
              {...register('gender')}
            />
          </div>
        </Card>

        {/* Employment Details */}
        <Card className="animate-fadeIn" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center text-blue-500">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Employment Details
              </h2>
              <p className="text-sm text-slate-500 font-medium">
                Job-related information
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <Select
              label="Department"
              options={departments}
              placeholder="Select department"
              error={errors.department?.message}
              disabled={isViewMode}
              {...register('department')}
            />
            <Select
              label="Designation"
              options={designations}
              placeholder="Select designation"
              error={errors.designation?.message}
              disabled={isViewMode}
              {...register('designation')}
            />
            <Select
              label="Branch"
              options={branches}
              placeholder="Select branch"
              error={errors.branch?.message}
              disabled={isViewMode}
              {...register('branch')}
            />
            <Select
              label="Employment Type"
              options={[
                { value: 'Full-Time', label: 'Full-Time' },
                { value: 'Part-Time', label: 'Part-Time' },
                { value: 'Contract', label: 'Contract' },
                { value: 'Intern', label: 'Intern' },
                { value: 'Probation', label: 'Probation' },
              ]}
              error={errors.employmentType?.message}
              disabled={isViewMode}
              {...register('employmentType')}
            />
            <Input
              label="Joining Date"
              type="date"
              error={errors.joiningDate?.message}
              disabled={isViewMode}
              {...register('joiningDate')}
            />
            <Input
              label="Basic Salary"
              type="number"
              placeholder="Enter basic salary"
              error={errors.basicSalary?.message}
              disabled={isViewMode}
              {...register('basicSalary')}
            />
            <Input
              label="Probation Period"
              placeholder="e.g. 3 months"
              error={errors.probationPeriod?.message}
              disabled={isViewMode}
              {...register('probationPeriod')}
            />
          </div>
        </Card>

        {/* Attendance Settings */}
        <Card className="animate-fadeIn" style={{ animationDelay: '250ms' }}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-orange-500/20 flex items-center justify-center text-orange-500">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Attendance Settings
              </h2>
              <p className="text-sm text-slate-500 font-medium">
                Configure location-based attendance settings
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="flex-1">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Location Binded Attendance
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  When enabled, employee can only mark attendance within the branch radius.
                </p>
              </div>
              <div className="flex items-center h-5">
                <input
                  id="geofenceEnabled"
                  type="checkbox"
                  className="w-5 h-5 rounded border-slate-300 text-primary focus:ring-primary cursor-pointer disabled:cursor-not-allowed"
                  disabled={isViewMode}
                  {...register('geofenceEnabled')}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 sm:gap-4 animate-fadeIn" style={{ animationDelay: '300ms' }}>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate('/employees')}
          >
            Cancel
          </Button>
          {!isViewMode && (
            <Button
              type="submit"
              isLoading={isLoading}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {isEditing ? 'Update Employee' : 'Create Employee'}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
};

export default EmployeeFormPage;

