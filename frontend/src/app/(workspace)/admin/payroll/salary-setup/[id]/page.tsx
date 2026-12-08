'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { payrollApi, SalaryComponents } from '@/lib/payrollApi';
import { fetchEmployeeAdminProfile, EmployeeAdminProfile } from '@/lib/employeeAdminApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

export default function SalarySetupPage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [employee, setEmployee] = useState<EmployeeAdminProfile['employee'] | null>(null);
  const [salary, setSalary] = useState<SalaryComponents>({
    basic: 0,
    hra: 0,
    specialAllowance: 0,
    otherEarnings: [],
    otherDeductions: [],
  });
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [error, setError] = useState('');

  const grossMonthly = salary.basic + salary.hra + salary.specialAllowance +
    salary.otherEarnings.reduce((sum, e) => sum + e.amount, 0) -
    salary.otherDeductions.reduce((sum, d) => sum + d.amount, 0);

  useEffect(() => {
    loadData();
  }, [employeeId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [profile, existingSalary] = await Promise.all([
        fetchEmployeeAdminProfile(employeeId),
        payrollApi.getEmployeeSalary(employeeId).catch(() => null),
      ]);
      setEmployee(profile.employee);
      if (existingSalary?.components) {
        setSalary(existingSalary.components);
        if (existingSalary.effectiveFrom) {
          setEffectiveFrom(existingSalary.effectiveFrom.slice(0, 10));
        }
      }
    } catch (err) {
      setError('Failed to load employee data');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!effectiveFrom) {
      setError('Please select effective date');
      return;
    }
    if (salary.basic <= 0) {
      setError('Basic salary must be greater than 0');
      return;
    }

    try {
      setSaving(true);
      setError('');
      await payrollApi.createSalaryStructure(employeeId, {
        components: salary,
        effectiveFrom,
      });
      router.back();
    } catch (err: any) {
      setError(err.message || 'Failed to save salary structure');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Employee Salary Configuration</h1>
        <p className="text-gray-600">Team & People / Employee Management / Employee / Salary & Payroll</p>
      </div>

      {employee && (
        <Card className="mb-6 p-4">
          <h2 className="font-semibold mb-2">Employee Information</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Name:</span>
              <span className="ml-2 font-medium">{employee.fullName}</span>
            </div>
            <div>
              <span className="text-gray-600">Employee ID:</span>
              <span className="ml-2 font-medium">{employee.employeeCode}</span>
            </div>
            <div>
              <span className="text-gray-600">Designation:</span>
              <span className="ml-2 font-medium">{employee.designation}</span>
            </div>
            <div>
              <span className="text-gray-600">Department:</span>
              <span className="ml-2 font-medium">{employee.department}</span>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-lg font-semibold mb-4">Salary Components (Monthly)</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Effective From</label>
            <Input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Basic Salary (₹)</label>
            <Input
              type="number"
              value={salary.basic / 100}
              onChange={(e) => setSalary({ ...salary, basic: Number(e.target.value) * 100 })}
              className="w-full"
              min="0"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">House Rent Allowance (₹)</label>
            <Input
              type="number"
              value={salary.hra / 100}
              onChange={(e) => setSalary({ ...salary, hra: Number(e.target.value) * 100 })}
              className="w-full"
              min="0"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Special Allowance (₹)</label>
            <Input
              type="number"
              value={salary.specialAllowance / 100}
              onChange={(e) => setSalary({ ...salary, specialAllowance: Number(e.target.value) * 100 })}
              className="w-full"
              min="0"
            />
          </div>

          <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="text-sm text-gray-600 mb-1">Monthly Gross Salary</div>
            <div className="text-2xl font-bold text-green-700">₹{(grossMonthly / 100).toFixed(2)}</div>
            <div className="text-sm text-gray-600 mt-1">Annual Gross: ₹{(grossMonthly * 12 / 100).toFixed(2)}</div>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3 mt-6">
            <Button variant="secondary" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save Salary'}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
