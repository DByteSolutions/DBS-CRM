'use client';

import { useState, useEffect } from 'react';
import { payrollApi, EmployeePayrollEntry } from '@/lib/payrollApi';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export default function MySalaryPage() {
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<EmployeePayrollEntry[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<EmployeePayrollEntry | null>(null);

  useEffect(() => {
    loadPayrollHistory();
  }, []);

  const loadPayrollHistory = async () => {
    try {
      setLoading(true);
      const data = await payrollApi.getMyPayrollHistory();
      setEntries(data);
      if (data.length > 0) {
        setSelectedEntry(data[0]);
      }
    } catch (err) {
      console.error('Failed to load payroll history');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPayslip = async (entryId: string) => {
    alert('PDF download would be triggered here');
  };

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">My Salary</h1>
        <p className="text-gray-600">View your monthly salary, earnings, deductions and payslips.</p>
      </div>

      {entries.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-gray-600">No published payslips available yet.</p>
        </Card>
      ) : (
        <>
          <div className="mb-6">
            <select
              value={selectedEntry?._id || ''}
              onChange={(e) => {
                const entry = entries.find((ent) => ent._id === e.target.value);
                setSelectedEntry(entry || null);
              }}
              className="border rounded px-3 py-2"
            >
              {entries.map((entry) => (
                <option key={entry._id} value={entry._id}>
                  {(entry.payrollRunId as any).period}
                </option>
              ))}
            </select>
          </div>

          {selectedEntry && (
            <>
              <Card className="p-6 mb-6">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h2 className="text-lg font-semibold">Net Salary Payable</h2>
                    <p className="text-gray-600">
                      Gross ₹{(selectedEntry.earnings.grossEarnings / 100).toFixed(2)} - Deductions ₹{(selectedEntry.deductions.totalDeductions / 100).toFixed(2)}
                    </p>
                  </div>
                  <Button onClick={() => handleDownloadPayslip(selectedEntry._id)}>
                    Download Payslip
                  </Button>
                </div>
                <div className="text-4xl font-bold text-green-700">
                  ₹{(selectedEntry.netPayable / 100).toFixed(2)}
                </div>
              </Card>

              <div className="grid grid-cols-4 gap-4 mb-6">
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Gross Earnings</div>
                  <div className="text-xl font-bold">₹{(selectedEntry.earnings.grossEarnings / 100).toFixed(2)}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Total Deductions</div>
                  <div className="text-xl font-bold">₹{(selectedEntry.deductions.totalDeductions / 100).toFixed(2)}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-sm text-gray-600">LOP Days</div>
                  <div className="text-xl font-bold">{selectedEntry.deductions.lopDays}</div>
                </Card>
                <Card className="p-4">
                  <div className="text-sm text-gray-600">Payment Status</div>
                  <div className="text-xl font-bold">{selectedEntry.paymentStatus}</div>
                </Card>
              </div>

              <Card className="p-6 mb-6">
                <h3 className="font-semibold mb-4">Earnings</h3>
                <table className="w-full text-sm">
                  <tbody>
                    <tr className="border-b">
                      <td className="py-2">Basic Salary</td>
                      <td className="text-right py-2">₹{(selectedEntry.earnings.basic / 100).toFixed(2)}</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-2">HRA</td>
                      <td className="text-right py-2">₹{(selectedEntry.earnings.hra / 100).toFixed(2)}</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-2">Special Allowance</td>
                      <td className="text-right py-2">₹{(selectedEntry.earnings.specialAllowance / 100).toFixed(2)}</td>
                    </tr>
                    <tr className="border-b">
                      <td className="py-2">Other Earnings</td>
                      <td className="text-right py-2">₹{(selectedEntry.earnings.otherEarnings / 100).toFixed(2)}</td>
                    </tr>
                    <tr className="border-b font-semibold">
                      <td className="py-2">Gross Earnings</td>
                      <td className="text-right py-2">₹{(selectedEntry.earnings.grossEarnings / 100).toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </Card>

              <Card className="p-6 mb-6">
                <h3 className="font-semibold mb-4">Deductions</h3>
                <table className="w-full text-sm">
                  <tbody>
                    {selectedEntry.deductions.lopDays > 0 && (
                      <tr className="border-b">
                        <td className="py-2">LOP ({selectedEntry.deductions.lopDays} Days)</td>
                        <td className="text-right py-2">₹{(selectedEntry.deductions.lopDeduction / 100).toFixed(2)}</td>
                      </tr>
                    )}
                    {selectedEntry.deductions.pf > 0 && (
                      <tr className="border-b">
                        <td className="py-2">PF</td>
                        <td className="text-right py-2">₹{(selectedEntry.deductions.pf / 100).toFixed(2)}</td>
                      </tr>
                    )}
                    {selectedEntry.deductions.tds > 0 && (
                      <tr className="border-b">
                        <td className="py-2">TDS</td>
                        <td className="text-right py-2">₹{(selectedEntry.deductions.tds / 100).toFixed(2)}</td>
                      </tr>
                    )}
                    {selectedEntry.deductions.professionalTax > 0 && (
                      <tr className="border-b">
                        <td className="py-2">Professional Tax</td>
                        <td className="text-right py-2">₹{(selectedEntry.deductions.professionalTax / 100).toFixed(2)}</td>
                      </tr>
                    )}
                    {selectedEntry.deductions.otherDeductions > 0 && (
                      <tr className="border-b">
                        <td className="py-2">Other Deductions</td>
                        <td className="text-right py-2">₹{(selectedEntry.deductions.otherDeductions / 100).toFixed(2)}</td>
                      </tr>
                    )}
                    <tr className="border-b font-semibold">
                      <td className="py-2">Total Deductions</td>
                      <td className="text-right py-2">₹{(selectedEntry.deductions.totalDeductions / 100).toFixed(2)}</td>
                    </tr>
                  </tbody>
                </table>
              </Card>

              <Card className="p-6">
                <h3 className="font-semibold mb-4">Leave Summary</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Earned Leave Opening:</span>
                    <span className="ml-2 font-medium">{selectedEntry.leaveSnapshot.earnedLeaveOpening} Days</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Earned Leave Accrued:</span>
                    <span className="ml-2 font-medium">{selectedEntry.leaveSnapshot.earnedLeaveAccrued} Days</span>
                  </div>
                  <div>
                    <span className="text-gray-600">EL Used:</span>
                    <span className="ml-2 font-medium">{selectedEntry.leaveSnapshot.earnedLeaveUsed} Days</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Earned Leave Remaining:</span>
                    <span className="ml-2 font-medium">{selectedEntry.leaveSnapshot.earnedLeaveClosing} Days</span>
                  </div>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
