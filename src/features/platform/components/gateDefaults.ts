/* Default staged payload for the five onboarding gates. Pure data only. */
export const DEFAULT_GATES: any = {
  legal: {
    entity_type: 'trust', legal_name: '', registration_no: '', registration_authority: '',
    pan: '', gstin: null, gst_exempt_below_threshold: false, gstin_covered_by_firms: false,
    govt_codes: {
      udise_plus: '', board_name: '', board_affiliation_no: '', school_code: '',
      state_recognition_no: '', aishe_code: '', regulatory_body: '', regulatory_approval_id: '',
      affiliating_university_code: '', autonomous_status: false, not_applicable: [],
    },
    signatory: { name: '', designation: 'Principal', custom_designation: '', signature_asset: null },
    assets: { logo: null, letterhead: null, seal: null },
    pending_exceptions: [],
  },
  compliance: {
    msa_ref: null, order_form_ref: null, dpa_ref: null,
    dpa_accepted: false, dpa_signatory: '', dpa_accepted_at: null,
    grievance_officer: { name: '', email: '', phone: '', address: '', sla_days: 90 },
    breach_escalation: null,
    notices_by_lang: { en: { version: 'v1', body_text: '' }, te: { version: 'v1', body_text: '' } },
    retention: { processing_logs: 1, financial_tax: 8, contracts: 8, academic_tc: 'permanent' },
  },
  financial: {
    firms: [
      { code: 'TUITION', name: 'Tuition Trust', taxable: false, gstin: null, bank_ref: null, gateway_ref: null },
      { code: 'OTHER', name: '', taxable: false, gstin: null, bank_ref: null, gateway_ref: null },
    ],
    default_gstin: '',
    counters: [
      { series_key: 'application', last_used: 0, prefix: 'APP' },
      { series_key: 'admission', last_used: 0, prefix: 'ADM' },
      { series_key: 'fee_receipt', last_used: 0, prefix: 'RCPT' },
      { series_key: 'certificate', last_used: 0, prefix: 'CERT' },
    ],
    policies: { fiscal_year_start_month: 4, late_fee_rule: '', concession_ceiling: 0, refund_policy: '' },
  },
  comms: {
    domain: { mode: 'platform_subdomain', host: null, dns_attested: false, tls_attested: false, evidence_ref: null, attestation: null },
    email_mode: 'platform_default', smtp_ref: null, spf_dkim_attested: false,
    sms: {
      enabled: false, dlt_entity_id: '', dlt_sender_header: '', dlt_template_ids: [],
      dlt_pe_tm_chain_id: '', dlt_pe_tm_chain_approved: false, sms_disabled_attested: false,
      attestation: null,
    },
    waba: { enabled: false, ref: null },
  },
  governance: {
    academic_owner: { name: '', email: '' },
    accounts_owner: { name: '', email: '' },
    single_owner_attested: false, attested_by: '', attested_at: null,
  },
}
