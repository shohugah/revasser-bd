# Website orders → Google Sheet

Every order placed on revasserbd.shop becomes a row in your Google Sheet, and you get an email.
Track Order on the website shows the **Status** you set in the sheet.

## One-time setup (about 10 minutes)

1. Sign in to Google as revasserbd@gmail.com and create a new Google Sheet named **Revasser Orders**.
2. In the sheet: **Extensions → Apps Script**. Delete what is there, paste everything from `Code.gs`, and press **Save**.
3. Choose **setup** in the function menu at the top and press **Run**. Google asks for permission: allow it.
   (Google may say the app is unverified, because it is your own script. Choose *Advanced → Go to project*.)
   The log at the bottom prints `ORDERS_SECRET for Vercel: …`.
   The same code is easier to copy from **Project Settings (gear icon) → Script Properties → SECRET**:
   click Edit script properties, click the value, Cmd+A, Cmd+C.
4. **Deploy → New deployment →** gear icon **→ Web app**.
   *Execute as:* **Me**. *Who has access:* **Anyone**. Press **Deploy** and copy the **Web app URL**
   (it starts with `https://script.google.com/macros/s/` and ends with `/exec`).
5. In Vercel: project **revasser-bd → Settings → Environment Variables**, add two variables for
   **Production** and **Preview**:
   - `ORDERS_SCRIPT_URL` = the Web app URL from step 4
   - `ORDERS_SECRET` = the long secret from step 3
   Choose type **Secret** for both. Check both names appear in the list after Save.
6. Redeploy (Vercel → Deployments → ⋯ → Redeploy) so the site picks them up. A new commit also does it.

Never paste the secret into a chat, a file in this repository, or Pages CMS.

## Daily use

- New order → email "New order R…" arrives, and a row with Status **New** appears.
- Call the customer, then set Status: **Confirmed → Shipped → Delivered** (or **Cancelled / Returned**).
- **Message for customer** (last column) is shown on Track Order, for example the courier and the day.
- You can add your own columns or move columns. The script finds them by their heading, so keep the
  heading names the same.

## If you change Code.gs later

Deploy → **Manage deployments** → edit (pencil) → Version: **New version** → Deploy. The URL stays the same.

## Admin dashboard (reports)

The dashboard at `/admin` reads orders and stock. Only the Products screen changes the sheet.

1. Paste the new `Code.gs`, **Save**, choose **setupAdmin** and press **Run**.
2. Copy the secret from **Project Settings → Script Properties → ADMIN_SECRET**.
3. Vercel → Environment Variables → add `ADMIN_SHEET_SECRET` (type **Secret**) for Production and Preview.
4. **Deploy → Manage deployments →** pencil → Version: **New version** → Deploy.

Never paste either secret into a chat or a file in this repository.

The dashboard reads the sheet each time you open it, so reload to see new orders.

If the dashboard says the secret was refused, copy ADMIN_SECRET again (not SECRET, not the Script ID).

The **Products** screen changes only Product Name, Regular Price, Promo Price, In Stock, Availability
and Show on website. Each change is recorded in an **Activity** tab (created on the first change).

Test copies use their own sheet, set with branch-only Preview settings in Vercel. Rebuild after changing them.

The **Orders** screens show customer details to the signed-in admin and change only Status,
Message for customer and, when you ask, product stock. Two columns are added at the end of the
Orders tab: **Lines** (what was taken from stock) and **Stock returned**.

The **Coupons** screen adds and changes codes in the **Coupons** tab (Code, Type, Value, Minimum
order, Active). It never deletes or renames a code; switch it off instead.

Pack and ship an order only after you have confirmed it by phone.

## Weekly backup

Once a week (Sunday, about 3 AM Dhaka time) the script copies every tab of this sheet into one
private file in your Google Drive called **Revasser order sheet backups**. Each copy is a set of tabs
named with its date (for example `2026-12-13 Orders`). The last 8 copies are kept; older copies are
removed from the backup file only. Your order sheet is never changed, apart from one line in
**Activity** ("Weekly backup … Copy saved"), which also shows on the admin Activity screen.

Turn it on (once):
1. Paste the new `Code.gs` and press **Save**. (No new deployment is needed: the website keeps working as it is.)
2. Choose **installWeeklyBackup** in the function menu and press **Run**. Google asks for permission to
   run the script when you are not there: allow it. The first copy is made straight away.
3. Open Google Drive and check **Revasser order sheet backups** is there.

The backup file holds customer names, phone numbers and addresses, like the order sheet. Keep it
private: don't share it. Don't delete or rename its **About** tab; the script uses it to recognise the file.

To bring something back, open the backup file, copy the cells you need and paste them into the order
sheet. If a weekly copy fails, Google emails you about it. To stop the backups: Apps Script →
**Triggers** (clock icon) → delete the `weeklyBackup` trigger.
