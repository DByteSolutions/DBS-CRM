'use client';

import { useState, useEffect } from 'react';
import { payrollApi, PayrollPolicy } from '@/lib/payrollApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

export default function PayrollRulesPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState<Partial<PayrollPolicy>>({
    effectiveFrom: new Date().toISOString().slice(0, 10),
    payrollFrequency: 'Monthly',
    businessTimezone: 'Asia/Kolkata',
    payrollCutoff: 'Month End',
    preferredPayoutDay: 5,
    lopCalculationBasis: 'Fixed 30 Days',
    lopDeductionBase: 'Gross Salary',
    paidLeavePolicy: {
      earnedLeaveEligible: true,
      accrualPerMonth: 1.5,
      maxAccrual: 30,
      carryForward: true,
      maxCarryForward: 10,
      eligibleLeaveTypes: ['Earned Leave', 'Casual Leave', 'Sick Leave'],
    },
    roundingPolicy: {
      currency: 'INR',
      method: 'Round Nearest',
      precision: 0,
    },
    statutoryDeductions: {
      pfEnabled: false,
      pfRate: 12,
      esiEnabled: false,
      esiRate: 0.75,
      professionalTaxEnabled: false,
      professionalTaxRate: 2,
      tdsEnabled: false,
    },
    proratingRules: {
      joiningProration: true,
      leavingProration: true,
      method: 'Days',
    },
  });
  const [error, setError] = useState('');

  useEffect(() => {
    loadPolicy();
  }, []);

  const loadPolicy = async () => {
    try {
      setLoading(true);
      const data = await payrollApi.getActivePayrollPolicy();
      if (data) {
        setPolicy(data);
      }
    } catch (err) {
      console.error('Failed to load policy');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      await payrollApi.createOrUpdatePayrollPolicy(policy);
      alert('Payroll rules saved successfully');
    } catch (err: any) {
      setError(err.message || 'Failed to save payroll rules');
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
        <h1 className="text-2xl font-bold">Payroll & Deduction Rules</h1>
        <p className="text-gray-600">Team & People / Payroll Management / Payroll Rules</p>
      </div>

      <div className="space-y-6">
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">General Payroll Settings</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Effective From</label>
              <Input
                type="date"
                value={policy.effectiveFrom}
                onChange={(e) => setPolicy({ ...policy, effectiveFrom: e.target.value })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Payroll Frequency</label>
              <select
                value={policy.payrollFrequency}
                onChange={(e) => setPolicy({ ...policy, payrollFrequency: e.target.value })}
                className="w-full border rounded p-2"
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="Bi-Weekly">Bi-Weekly</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Payroll Cutoff</label>
              <select
                value={policy.payrollCutoff}
                onChange={(e) => setPolicy({ ...policy, payrollCutoff: e.target.value })}
                className="w-full border rounded p-2"
              >
                <option value="Month End">Month End</option>
                <option value="25th">25th</option>
                <option value="20th">20th</option>
                <option value="15th">15th</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Preferred Payout Day</label>
              <Input
                type="number"
                value={policy.preferredPayoutDay}
                onChange={(e) => setPolicy({ ...policy, preferredPayoutDay: Number(e.target.value) })}
                min="1"
                max="31"
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">LOP Calculation Basis</label>
              <select
                value={policy.lopCalculationBasis}
                onChange={(e) => setPolicy({ ...policy, lopCalculationBasis: e.target.value })}
                className="w-full border rounded p-2"
              >
                <option value="Fixed 30 Days">Fixed 30 Days</option>
                <option value="Actual Calendar Days">Actual Calendar Days</option>
                <option value="Working Days">Working Days</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">LOP Deduction Base</label>
              <select
                value={policy.lopDeductionBase}
                onChange={(e) => setPolicy({ ...policy, lopDeductionBase: e.target.value })}
                className="w-full border rounded p-2"
              >
                <option value="Gross Salary">Gross Salary</option>
                <option value="Basic Salary">Basic Salary</option>
              </select>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Leave Policy</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Earned Leave Eligible</label>
              <select
                value={policy.paidLeavePolicy?.earnedLeaveEligible ? 'true' : 'false'}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    paidLeavePolicy: {
                      ...policy.paidLeavePolicy!,
                      earnedLeaveEligible: e.target.value === 'true',
                    },
                  })
                }
                className="w-full border rounded p-2"
              >
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Accrual Per Month</label>
              <Input
                type="number"
                value={policy.paidLeavePolicy?.accrualPerMonth}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    paidLeavePolicy: { ...policy.paidLeavePolicy!, accrualPerMonth: Number(e.target.value) },
                  })
                }
                className="w-full"
                step="0.5"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Max Accrual</label>
              <Input
                type="number"
                value={policy.paidLeavePolicy?.maxAccrual}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    paidLeavePolicy: { ...policy.paidLeavePolicy!, maxAccrual: Number(e.target.value) },
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Carry Forward</label>
              <select
                value={policy.paidLeavePolicy?.carryForward ? 'true' : 'false'}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    paidLeavePolicy: {
                      ...policy.paidLeavePolicy!,
                      carryForward: e.target.value === 'true',
                    },
                  })
                }
                className="w-full border rounded p-2"
              >
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Statutory Deductions</h2>
          <div className="space-y-3">
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={policy.statutoryDeductions?.pfEnabled}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    statutoryDeductions: {
                      ...policy.statutoryDeductions!,
                      pfEnabled: e.target.checked,
                    },
                  })
                }
              />
              <label className="text-sm">Provident Fund (PF)</label>
              <Input
                type="number"
                value={policy.statutoryDeductions?.pfRate}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    statutoryDeductions: { ...policy.statutoryDeductions!, pfRate: Number(e.target.value) },
                  })
                }
                className="w-24"
                placeholder="Rate %"
              />
            </div>
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={policy.statutoryDeductions?.tdsEnabled}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    statutoryDeductions: { ...policy.statutoryDeductions!, tdsEnabled: e.target.checked },
                  })
                }
              />
              <label className="text-sm">TDS</label>
            </div>
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={policy.statutoryDeductions?.professionalTaxEnabled}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    statutoryDeductions: {
                      ...policy.statutoryDeductions!,
                      professionalTaxEnabled: e.target.checked,
                    },
                  })
                }
              />
              <label className="text-sm">Professional Tax</label>
              <Input
                type="number"
                value={policy.statutoryDeductions?.professionalTaxRate}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    statutoryDeductions: {
                      ...policy.statutoryDeductions!,
                      professionalTaxRate: Number(e.target.value),
                    },
                  })
                }
                className="w-24"
                placeholder="Rate %"
              />
            </div>
          </div>
        </Card>

        {error && (
          <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Rules'}
          </Button>
        </div>
      </div>
    </div>
  );
}
