import React from 'react'
import DocumentEntryForm from '../components/DocumentEntryForm'
import DocumentView from '../components/DocumentView'

export const PurchaseEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="PURCHASE"
    title="Purchase Entry"
    subtitle="Receive stock from a supplier and post the purchase to the ledger."
    afterSavePath="/dashboard/stores/purchases"
  />
)

export const PurchaseView: React.FC = () => (
  <DocumentView
    title="Purchase View"
    subtitle="Every purchase with its stock and ledger effect."
    documentType="PURCHASE"
    entryPath="/dashboard/stores/purchases/entry"
  />
)

export const PurchaseReturns: React.FC = () => (
  <DocumentView
    title="Purchase Returns"
    subtitle="Returns await approval; stock is issued back only after approval."
    documentType="PURCHASE_RETURN"
    entryPath="/dashboard/stores/purchases/returns/entry"
  />
)

export const PurchaseReturnEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="PURCHASE_RETURN"
    title="Purchase Return Entry"
    subtitle="Select the original purchase; returned quantities cannot exceed what remains."
    afterSavePath="/dashboard/stores/purchases/returns"
  />
)
