/**
 * Review accounts whose invoices were held.
 *
 *   npm run senders                       # list held invoices
 *   npm run senders -- approve <user id>  # let this account send freely
 *   npm run senders -- block <user id>    # stop this account sending
 *   npm run senders -- reset <user id>    # back to the normal limits
 *
 * `npm run senders:prod` does the same on the production database.
 */
import pg from "pg";

const STATUS = { approve: "approved", block: "blocked", reset: null };
const [action = "list", userId] = process.argv.slice(2);

if (action !== "list" && (!(action in STATUS) || !userId)) {
  console.error("Usage: senders [list | approve <id> | block <id> | reset <id>]");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Error: DATABASE_URL is not set.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString: url.replace(/[?&]sslmode=[^&]*/g, ""),
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: true },
});
await client.connect();
try {
  if (action === "list") {
    const { rows } = await client.query(
      `SELECT h.created_at, h.reason, h.recipient, h.user_id, u.email,
              u.created_at AS joined, u.sending_status, i.invoice_number,
              i.company->>'name' AS sender
       FROM held_invoices h
       JOIN users u ON u.id = h.user_id
       LEFT JOIN invoices i ON i.id = h.invoice_id AND i.user_id = h.user_id
       WHERE u.sending_status IS NULL
       ORDER BY h.created_at DESC LIMIT 100`,
    );
    if (!rows.length) console.log("Nothing is on hold.");
    for (const r of rows) {
      console.log(
        `\n${r.reason}\n  Invoice  ${r.invoice_number ?? "(deleted)"} from "${r.sender ?? "?"}" to ${r.recipient}` +
          `\n  Account  ${r.email}, joined ${r.joined.toISOString().slice(0, 10)}` +
          `\n  Held     ${r.created_at.toISOString()}\n  User ID  ${r.user_id}`,
      );
    }
  } else {
    const { rowCount } = await client.query(
      "UPDATE users SET sending_status = $1 WHERE id = $2",
      [STATUS[action], userId],
    );
    if (rowCount) console.log(`Done: ${action} ${userId}`);
    else {
      console.error("No account has that ID.");
      process.exitCode = 1;
    }
  }
} finally {
  await client.end();
}
