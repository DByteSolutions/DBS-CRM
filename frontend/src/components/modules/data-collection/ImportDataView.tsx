'use client';

import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Download,
  Check,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import {
  validateCsvImport,
  executeCsvImport,
  CsvValidationResult,
  CsvImportExecutionResult
} from '@/lib/dataCollectionApi';

interface ImportDataViewProps {
  onImportComplete: () => void;
}

const CRM_FIELDS = [
  { label: 'Full Name', value: 'contactPerson.name' },
  { label: 'Email Address', value: 'contactPerson.email' },
  { label: 'Phone Number', value: 'contactPerson.phone' },
  { label: 'Company Name', value: 'companyName' },
  { label: 'Designation / Title', value: 'contactPerson.designation' },
  { label: 'Location / City', value: 'location' },
  { label: 'Estimated Budget', value: 'estimatedBudgetRupees' },
  { label: 'Service Requirement', value: 'serviceRequirement' },
  { label: 'Source Channel', value: 'source' },
  { label: 'Skip Column (Do not import)', value: 'skip' }
];

export const ImportDataView: React.FC<ImportDataViewProps> = ({ onImportComplete }) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, any>[]>([]);
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<CsvValidationResult | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<CsvImportExecutionResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Parse CSV client-side into JSON
  const handleFileSelected = (file: File) => {
    setErrorMessage(null);
    if (!file.name.endsWith('.csv')) {
      setErrorMessage('Please select a valid .csv file.');
      return;
    }

    setFileName(file.name);
    setFileSize(`${(file.size / 1024).toFixed(1)} KB`);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setErrorMessage('The CSV file appears to be empty or has no data rows.');
        return;
      }

      // Simple CSV header parse
      const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''));
      setCsvHeaders(headers);

      // Guess initial mapping
      const initialMap: Record<string, string> = {};
      headers.forEach((h) => {
        const lower = h.toLowerCase();
        if (lower.includes('name')) initialMap[h] = 'contactPerson.name';
        else if (lower.includes('mail')) initialMap[h] = 'contactPerson.email';
        else if (lower.includes('phone') || lower.includes('mobile')) initialMap[h] = 'contactPerson.phone';
        else if (lower.includes('company') || lower.includes('org')) initialMap[h] = 'companyName';
        else if (lower.includes('designation') || lower.includes('title') || lower.includes('role')) initialMap[h] = 'contactPerson.designation';
        else if (lower.includes('location') || lower.includes('city')) initialMap[h] = 'location';
        else if (lower.includes('budget')) initialMap[h] = 'estimatedBudgetRupees';
        else if (lower.includes('requirement') || lower.includes('service')) initialMap[h] = 'serviceRequirement';
        else if (lower.includes('source')) initialMap[h] = 'source';
        else initialMap[h] = 'skip';
      });
      setFieldMapping(initialMap);

      const rows: Record<string, any>[] = [];
      for (let i = 1; i < Math.min(lines.length, 100); i++) {
        const values = lines[i].split(',').map((v) => v.trim().replace(/^["']|["']$/g, ''));
        const rowObj: Record<string, any> = {};
        headers.forEach((h, idx) => {
          rowObj[h] = values[idx] || '';
        });
        rows.push(rowObj);
      }
      setParsedRows(rows);
      setCurrentStep(2);
    };
    reader.readAsText(file);
  };

  // Download Sample CSV
  const handleDownloadSample = () => {
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      'Prospect Name,Company Name,Email,Phone,Designation,Location,Estimated Budget,Service Requirement,Source\n' +
      'Rahul Mehta,Nexora Tech,rahul.mehta@nexora.com,+91 98765 43210,Head of Operations,"Bengaluru, India",150000,Full CRM Deployment,Website Forms\n' +
      'Priya Gupta,BrightEdge Solutions,priya.gupta@brightedge.com,+91 98200 14567,Marketing Manager,"Mumbai, India",200000,Web Development,LinkedIn\n' +
      'Vikram Singh,CloudFlex,vikram.singh@cloudflex.io,+91 98111 77889,CTO,"New Delhi, India",350000,Cloud Architecture,Referral\n';

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'dream_byte_crm_prospects_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Step 2 to Step 3: Validate
  const handleValidate = async () => {
    try {
      setIsValidating(true);
      setErrorMessage(null);

      const res = await validateCsvImport({
        fileName: fileName || 'import.csv',
        fieldMapping,
        rows: parsedRows
      });

      setValidationResult(res);
      setCurrentStep(3);
    } catch (err: any) {
      setErrorMessage(err.message || 'Validation failed. Please verify field mapping.');
    } finally {
      setIsValidating(false);
    }
  };

  // Step 3 to Step 4: Execute Import
  const handleExecuteImport = async () => {
    try {
      setIsImporting(true);
      setErrorMessage(null);

      const res = await executeCsvImport({
        fileName: fileName || 'import.csv',
        fieldMapping,
        rows: parsedRows,
        skipDuplicates: true
      });

      setImportResult(res);
      setCurrentStep(4);
    } catch (err: any) {
      setErrorMessage(err.message || 'Import execution failed.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 4-Step Progress Indicator */}
      <div className="bg-white rounded-xl border border-gray-200 px-6 py-4 shadow-xs">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          {[
            { num: 1, label: 'Upload File' },
            { num: 2, label: 'Map Fields' },
            { num: 3, label: 'Validate Data' },
            { num: 4, label: 'Import' }
          ].map((s, idx) => {
            const isCompleted = currentStep > s.num;
            const isCurrent = currentStep === s.num;

            return (
              <React.Fragment key={s.num}>
                <div className="flex items-center space-x-2.5">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition ${
                      isCompleted
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-blue-600 text-white ring-4 ring-blue-50'
                        : 'bg-gray-100 text-gray-400'
                    }`}
                  >
                    {isCompleted ? <Check className="w-4 h-4" /> : s.num}
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      isCurrent ? 'text-gray-900' : isCompleted ? 'text-gray-700' : 'text-gray-400'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < 3 && (
                  <div
                    className={`flex-1 h-0.5 mx-4 ${
                      currentStep > idx + 1 ? 'bg-emerald-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center space-x-2">
          <XCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* STEP 1: Upload File */}
      {currentStep === 1 && (
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8 bg-white rounded-xl border border-gray-200 p-8 shadow-xs flex flex-col items-center justify-center min-h-[380px] text-center">
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileSelected(e.target.files[0]);
                }
              }}
              className="hidden"
            />

            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <UploadCloud className="w-8 h-8" />
            </div>

            <h3 className="text-base font-bold text-gray-900 mb-1">Upload Your CSV File</h3>
            <p className="text-xs text-gray-500 mb-6 max-w-sm">
              Drag and drop your file here, or click the button below to browse from your computer.
            </p>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              Choose File
            </button>

            <p className="text-[11px] text-gray-400 mt-4">
              Supported format: <span className="font-semibold text-gray-600">.CSV</span> &nbsp;|&nbsp; Max file size: <span className="font-semibold text-gray-600">10 MB</span>
            </p>
          </div>

          <div className="col-span-4 bg-white rounded-xl border border-gray-200 p-6 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-gray-900">Import Guidelines</h4>
            <ul className="space-y-3 text-xs text-gray-600">
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Use a CSV file (.csv) formatted with standard commas.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Include column headers in the first row.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Max 5,000 records per upload file.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Ensure valid email and phone format for duplicate checking.</span>
              </li>
              <li className="flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                <span>Duplicates will be automatically detected against existing prospects and leads.</span>
              </li>
            </ul>

            <div className="pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleDownloadSample}
                className="w-full flex items-center justify-center space-x-2 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
              >
                <Download className="w-4 h-4 text-gray-500" />
                <span>Download Sample CSV</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Map Fields */}
      {currentStep === 2 && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Map CSV Columns to CRM Fields</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                File: <span className="font-semibold text-gray-700">{fileName}</span> ({fileSize}) • {parsedRows.length} sample rows
              </p>
            </div>
            <button
              onClick={() => setCurrentStep(1)}
              className="text-xs text-gray-500 hover:text-gray-800 flex items-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Change File</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/75 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-6">CSV Column Header</th>
                  <th className="py-3 px-6">Sample Value (Row 1)</th>
                  <th className="py-3 px-6">CRM Prospect Field</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                {csvHeaders.map((header) => {
                  const sampleVal = parsedRows[0]?.[header] || '—';
                  const mapped = fieldMapping[header] || 'skip';

                  return (
                    <tr key={header} className="hover:bg-gray-50/50">
                      <td className="py-3 px-6 font-semibold text-gray-900">{header}</td>
                      <td className="py-3 px-6 text-gray-500 truncate max-w-xs">{sampleVal}</td>
                      <td className="py-3 px-6">
                        <select
                          value={mapped}
                          onChange={(e) =>
                            setFieldMapping({ ...fieldMapping, [header]: e.target.value })
                          }
                          className="w-64 text-xs px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-1 focus:ring-blue-500 bg-white"
                        >
                          {CRM_FIELDS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-6 border-t border-gray-200 bg-gray-50/50 flex items-center justify-between">
            <button
              onClick={() => setCurrentStep(1)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-white transition"
            >
              Back
            </button>
            <button
              onClick={handleValidate}
              disabled={isValidating}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5 disabled:opacity-50"
            >
              {isValidating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Validating Data...</span>
                </>
              ) : (
                <>
                  <span>Validate Data</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Validate Data */}
      {currentStep === 3 && validationResult && (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-xs">
              <span className="text-xs font-medium text-gray-500">Total Rows</span>
              <p className="text-2xl font-bold text-gray-900 mt-1">{validationResult.totalRows}</p>
            </div>
            <div className="bg-white rounded-xl border border-emerald-200 p-5 shadow-xs bg-emerald-50/20">
              <span className="text-xs font-medium text-emerald-700">Valid Records</span>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{validationResult.validRows}</p>
            </div>
            <div className="bg-white rounded-xl border border-amber-200 p-5 shadow-xs bg-amber-50/20">
              <span className="text-xs font-medium text-amber-700">Duplicate Warnings</span>
              <p className="text-2xl font-bold text-amber-700 mt-1">{validationResult.duplicateRows}</p>
            </div>
            <div className="bg-white rounded-xl border border-red-200 p-5 shadow-xs bg-red-50/20">
              <span className="text-xs font-medium text-red-700">Invalid Records</span>
              <p className="text-2xl font-bold text-red-700 mt-1">{validationResult.invalidRows}</p>
            </div>
          </div>

          {/* Preview Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Validation Preview (First 10 Records)</h3>
                <p className="text-xs text-gray-500">Review status and potential duplicates before inserting</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/75 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-6">Row</th>
                    <th className="py-3 px-6">Name</th>
                    <th className="py-3 px-6">Company</th>
                    <th className="py-3 px-6">Email</th>
                    <th className="py-3 px-6">Phone</th>
                    <th className="py-3 px-6">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {validationResult.previewRows?.slice(0, 10).map((row: any) => (
                    <tr key={row.rowIndex} className="hover:bg-gray-50/50">
                      <td className="py-3 px-6 font-mono text-gray-400">#{row.rowIndex}</td>
                      <td className="py-3 px-6 font-semibold text-gray-900">{row.name || '—'}</td>
                      <td className="py-3 px-6 text-gray-600">{row.company || '—'}</td>
                      <td className="py-3 px-6 text-gray-600">{row.email || '—'}</td>
                      <td className="py-3 px-6 text-gray-600">{row.phone || '—'}</td>
                      <td className="py-3 px-6">
                        {row.isDuplicate ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Duplicate Warning</span>
                          </span>
                        ) : !row.isValid ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-800">
                            <XCircle className="w-3 h-3" />
                            <span>Invalid Data</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Valid</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50/50 flex items-center justify-between">
              <button
                onClick={() => setCurrentStep(2)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-white transition"
              >
                Back to Mapping
              </button>
              <button
                onClick={handleExecuteImport}
                disabled={isImporting}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5 disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Executing Import...</span>
                  </>
                ) : (
                  <>
                    <span>Start Import ({validationResult.validRows} Records)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Import Complete */}
      {currentStep === 4 && importResult && (
        <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-xs text-center max-w-2xl mx-auto space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div>
            <h3 className="text-xl font-bold text-gray-900">Import Completed Successfully!</h3>
            <p className="text-xs text-gray-500 mt-1">
              Your prospects have been imported into Data Collection and are ready for verification.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <span className="text-xs text-gray-500 font-medium">Successfully Imported</span>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{importResult.importedRows}</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <span className="text-xs text-gray-500 font-medium">Skipped Duplicates</span>
              <p className="text-2xl font-bold text-amber-600 mt-1">{importResult.duplicateRows}</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <span className="text-xs text-gray-500 font-medium">Failed / Errors</span>
              <p className="text-2xl font-bold text-red-600 mt-1">{importResult.failedRows}</p>
            </div>
          </div>

          <div className="pt-4 flex items-center justify-center space-x-3">
            <button
              onClick={() => {
                setCurrentStep(1);
                setFileName(null);
                setParsedRows([]);
              }}
              className="px-4 py-2.5 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
            >
              Import Another File
            </button>
            <button
              onClick={onImportComplete}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              View Imported Records
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
