import React from 'react'
import DocumentEntryForm from '../components/DocumentEntryForm'
import DocumentView from '../components/DocumentView'

export const OutwardEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="OUTWARD"
    title="Outward Entry"
    subtitle="Request a transfer; stock is issued only after approval."
    afterSavePath="/dashboard/stores/outward"
  />
)

export const OutwardView: React.FC = () => (
  <DocumentView
    title="Outward View"
    subtitle="Transfer requests and issued stock."
    documentType="OUTWARD"
    entryPath="/dashboard/stores/outward/entry"
  />
)

export const ManageInwards: React.FC = () => (
  <DocumentView
    title="Manage Inwards"
    subtitle="GRN: confirm the destination receipt with accepted, rejected and damaged quantities."
    documentType="INWARD"
    confirmInward
  />
)
