-- Set DREAL DRIP's default OPay receiving account for manual transfers.
-- Existing custom account details are preserved.
update public.bank_settings
set bank_name = 'OPay',
    account_name = 'DREAL DRIP LTD',
    account_number = '9019409304'
where id = 1
  and coalesce(trim(bank_name), '') = ''
  and coalesce(trim(account_name), '') = ''
  and coalesce(trim(account_number), '') = '';
