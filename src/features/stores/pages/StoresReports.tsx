import React from 'react'
import ReportView from '../components/ReportView'

export const StoresReports: React.FC = () => (
  <ReportView
    title="Stores Reports"
    subtitle="Operational store reports over collections, stock, purchases and transfers."
    reports={[
      { value: 'store_collection_daily', label: 'Store Collection Daily' },
      { value: 'store_collection_between_dates', label: 'Store Collection Between Dates' },
      { value: 'store_collected_not_collected', label: 'Store Collected / Not Collected Students' },
      { value: 'stock_report', label: 'Stock Report' },
      { value: 'purchase_report', label: 'Purchase Report' },
      { value: 'outward_report', label: 'Outward Report' },
      { value: 'inward_report', label: 'Inward Report' },
    ]}
  />
)

export const StoresManagementReports: React.FC = () => (
  <ReportView
    title="Management Reports"
    subtitle="Branch-level collection summaries for management review."
    reports={[
      { value: 'branch_wise_collection', label: 'Branch Wise Store Collection' },
      { value: 'branch_collection_date_wise', label: 'Branch Store Collection Date Wise' },
    ]}
  />
)
