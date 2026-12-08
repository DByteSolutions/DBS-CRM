'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { payrollApi, PayrollRun, EmployeePayrollEntry } from '@/lib/payrollApi';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export default function MonthlyPayrollPage() {
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [entries, setEntries] = useState<EmployeePayrollEntry[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadPayrollRuns();
  }, []);

  const loadPayrollRuns = async () => {
    try {
      setLoading(true);
      const data = await payrollApi.getPayrollRuns(selectedPeriod);
      setRuns(data);
    } catch (err) {
      console.error('Failed to load payroll runs');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRun = async () => {
    const period = selectedPeriod || prompt('Enter period (YYYY-MM):');
    if (!period) return;

    try {
      setActionLoading(true);
      await payrollApi.createPayrollRun(period);
      loadPayrollRuns();
    } catch (err: any) {
      alert(err.message || 'Failed to create payroll run');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCalculate = async (runId: string) => {
    try {
      setActionLoading(true);
      const result = await payrollApi.calculatePayrollRun(runId);
      setSelectedRun(result.run);
      setEntries(result.entries);
      loadPayrollRuns();
    } catch (err: any) {
      alert(err.message || 'Failed to calculate payroll');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (runId: string) => {
    try {
      setActionLoading(true);
      await payrollApi.approvePayrollRun(runId);
      loadPayrollRuns();
      if (selectedRun?._id === runId) {
        const updated = await payrollApi.getPayrollRunDetails(runId);
        setSelectedRun(updated.run);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to approve payroll');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePublish = async (runId: string) => {
    try {
      setActionLoading(true);
      await payrollApi.publishPayrollRun(runId);
      loadPayrollRuns();
      if (selectedRun?._id === runId) {
        const updated = await payrollApi.getPayrollRunDetails(runId);
        setSelectedRun(updated.run);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to publish payslips');
    } finally {
      setActionLoading(false);
    }
  };

  const handleViewDetails = async (runId: string) => {
    try {
      setLoading(true);
      const result = await payrollApi.getPayrollRunDetails(runId);
      setSelectedRun(result.run);
      setEntries(result.entries);
    } catch (err) {
      console.error('Failed to load payroll details');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Draft':
        return 'bg-gray-100 text-gray-800';
      case 'Calculated':
        return 'bg-blue-100 text-blue-800';
      case 'HR Reviewed':
        return 'bg-yellow-100 text-yellow-800';
      case 'Approved':
        return 'bg-green-100 text-green-800';
      case 'Published':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Payroll Management</h1>
        <p className="text-gray-600">Team & People / Payroll Management / Monthly Payroll</p>
      </div>

      <div className="mb-6 flex gap-4 items-center">
        <input
          type="month"
          value={selectedPeriod}
          onChange={(e) => setSelectedPeriod(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E6E9F5] bg-white text-xs font-medium text-[#202844]"
        />
        <Button onClick={loadPayrollRuns}>Filter</Button>
        <Link
          href="/admin/payroll/rules"
          className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
        >
          Payroll Rules
        </Link>
        <Button onClick={handleCreateRun} disabled={actionLoading}>
          {actionLoading ? 'Creating...' : 'Create Payroll Run'}
        </Button>
      </div>

      {selectedRun && (
        <div className="mb-6">
          <Card className="p-4 mb-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold">Period: {selectedRun.period}</h2>
                <p className="text-sm text-gray-600">Status: <span className={`px-2 py-1 rounded ${getStatusColor(selectedRun.status)}`}>{selectedRun.status}</span></p>
              </div>
              <div className="flex gap-2">
                {selectedRun.status === 'Draft' && (
                  <Button onClick={() => handleCalculate(selectedRun._id)} disabled={actionLoading}>
                    Calculate
                  </Button>
                )}
                {(selectedRun.status === 'Calculated' || selectedRun.status === 'HR Reviewed') && (
                  <Button onClick={() => handleApprove(selectedRun._id)} disabled={actionLoading}>
                    Approve
                  </Button>
                )}
                {selectedRun.status === 'Approved' && (
                  <Button onClick={() => handlePublish(selectedRun._id)} disabled={actionLoading}>
                    Publish Payslips
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setSelectedRun(null)}>
                  Close
                </Button>
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="font-semibold mb-4">Payroll Summary</h3>
            <div className="grid grid-cols-4 gap-4 mb-4">
              <div className="p-3 bg-blue-50 rounded">
                <div className="text-sm text-gray-600">Employees</div>
                <div className="text-xl font-bold">{selectedRun.employeeCount}</div>
              </div>
              <div className="p-3 bg-green-50 rounded">
                <div className="text-sm text-gray-600">Gross Salary</div>
                <div className="text-xl font-bold">₹{(selectedRun.totalGrossPaise / 100).toFixed(2)}</div>
              </div>
              <div className="p-3 bg-red-50 rounded">
                <div className="text-sm text-gray-600">Total Deductions</div>
                <div className="text-xl font-bold">₹{(selectedRun.totalDeductionsPaise / 100).toFixed(2)}</div>
              </div>
              <div className="p-3 bg-purple-50 rounded">
                <div className="text-sm text-gray-600">Net Payable</div>
                <div className="text-xl font-bold">₹{(selectedRun.totalNetPaise / 100).toFixed(2)}</div>
              </div>
            </div>

            <h3 className="font-semibold mb-4">Employee Payroll Register</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">Employee</th>
                    <th className="text-right p-2">Gross Salary</th>
                    <th className="text-right p-2">Deductions</th>
                    <th className="text-right p-2">Net Salary</th>
                    <th className="text-center p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry._id} className="border-b">
                      <td className="p-2">
                        <div className="font-medium">{(entry.employeeId as any).fullName}</div>
                        <div className="text-xs text-gray-600">{(entry.employeeId as any).employeeCode}</div>
                      </td>
                      <td className="text-right p-2">₹{(entry.earnings.grossEarnings / 100).toFixed(2)}</td>
                      <td className="text-right p-2">₹{(entry.deductions.totalDeductions / 100).toFixed(2)}</td>
                      <td className="text-right p-2 font-semibold">₹{(entry.netPayable / 100).toFixed(2)}</td>
                      <td className="text-center p-2">
                        <span className={`px-2 py-1 rounded text-xs ${getStatusColor(selectedRun.status)}`}>
                          {selectedRun.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {!selectedRun && (
        <Card className="p-4">
          <h3 className="font-semibold mb-4">Payroll Runs</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Period</th>
                  <th className="text-center p-2">Status</th>
                  <th className="text-right p-2">Employees</th>
                  <th className="text-right p-2">Gross</th>
                  <th className="text-right p-2">Net</th>
                  <th className="text-center p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run._id} className="border-b">
                    <td className="p-2 font-medium">{run.period}</td>
                    <td className="text-center p-2">
                      <span className={`px-2 py-1 rounded text-xs ${getStatusColor(run.status)}`}>
                        {run.status}
                      </span>
                    </td>
                    <td className="text-right p-2">{run.employeeCount}</td>
                    <td className="text-right p-2">₹{(run.totalGrossPaise / 100).toFixed(2)}</td>
                    <td className="text-right p-2">₹{(run.totalNetPaise / 100).toFixed(2)}</td>
                    <td className="text-center p-2">
                      <Button
                        size="sm"
                        onClick={() => handleViewDetails(run._id)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
