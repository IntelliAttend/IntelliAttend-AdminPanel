import React from 'react'
import DocumentEntryForm from '../components/DocumentEntryForm'
import DocumentView from '../components/DocumentView'

export const SaleEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="SALE"
    title="Sale Entry"
    subtitle="Issue stock to a student or customer and record the collection."
    afterSavePath="/dashboard/stores/sales"
  />
)

export const SaleView: React.FC = () => (
  <DocumentView
    title="Sale View"
    subtitle="Every posted sale with its collection status."
    documentType="SALE"
    entryPath="/dashboard/stores/sales/entry"
  />
)

export const SaleReturns: React.FC = () => (
  <DocumentView
    title="Sale Returns"
    subtitle="Returned goods are received back into stock only after approval."
    documentType="SALE_RETURN"
    entryPath="/dashboard/stores/sales/returns/entry"
  />
)

export const SaleReturnEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="SALE_RETURN"
    title="Sale Return Entry"
    subtitle="Select the original sale; returned quantities cannot exceed what remains."
    afterSavePath="/dashboard/stores/sales/returns"
  />
)
