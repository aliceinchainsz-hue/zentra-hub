# Backup and restore / Yedekleme ve geri yükleme

Zentra Hub stores its data under `%LOCALAPPDATA%\Zentra Hub`. Close the app before copying or restoring data. Keep a separate copy of the current folder before replacing anything.

- **Local data → Create backup** saves three board files under `Data\Yedekler`: `projects.json`, `milestones.json`, and `notes.json`. Restore them together to `Data\Veri`.
- **Accounting → Settings → Back up ledger** saves a ledger snapshot under `Data\Muhasebe\Yedek`. Restore the selected snapshot to `Data\Muhasebe\Defter.json`.
- The sign-in record (`Oturum`) and manager data are not part of those snapshots. For whole-workspace backups, close the app and copy the entire Zentra Hub folder to protected storage. Do not share that copy or commit it to Git.
- CSV is an interchange format, not a backup. Both interface languages use the same semicolon-delimited format. Keep the header `referans;tarih;para;yön;tutar;açıklama` and the direction values `giriş` or `çıkış`. Dates are ISO `YYYY-MM-DD` and currencies follow their ISO codes.

Türkçe: Geri yüklemeden önce uygulamayı kapatın ve mevcut veri klasörünü güvenli bir yerde kopyalayın. Panonun üç JSON dosyasını aynı yedekten birlikte geri yükleyin. Muhasebe yedeği ayrıdır. Yerel oturum ve yönetici bilgileri için, uygulama kapalıyken tüm Zentra Hub klasörünü kopyalayın. CSV dışa aktarımı yedek değildir.
