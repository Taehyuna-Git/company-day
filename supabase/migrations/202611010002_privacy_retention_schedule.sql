-- Daily at 04:17 KST. Does not delete accounts or company data.
select cron.schedule('companyday-private-mail-retention','17 19 * * *',
 $$select public.cleanup_private_mail_data();$$);
