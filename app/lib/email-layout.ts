/**
 * The look shared by every email Invoicer sends. Mail apps ignore most modern
 * CSS, so this is tables and inline styles. The <style> block only adds the
 * phone and dark mode touches, and the emails still read well without it.
 */

const SITE = "https://www.invoicer.cv";

export const INK = "#0d0d0d";
export const MUTED = "#5f5f66";
export const RULE = "#e5e5e8";
export const FILL = "#f4f4f5";

/** The drawn logo in white, for use on the black panel only. */
export const EMAIL_LOGO = `<img src="${SITE}/email-logo.png" width="112" height="24" alt="Invoicer" style="display:block;border:0;color:#ffffff;font-size:18px;font-weight:600;line-height:24px;" />`;

/**
 * The logo in black, for the foot of an invoice. The picture has a white
 * ground, so it still shows if a mail app turns the page dark.
 */
export const EMAIL_LOGO_INK = `<img src="${SITE}/email-logo-ink.png" width="93" height="20" alt="Invoicer" style="display:block;border:0;color:${INK};font-size:16px;font-weight:600;line-height:20px;" />`;

/** The black panel that carries the one thing the email is about. */
export function emailPanel(content: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;">
      <tr>
        <td class="panel" bgcolor="${INK}" style="background:${INK};border-radius:20px;padding:28px;color:#ffffff;">${content}</td>
      </tr>
    </table>`;
}

/** Wraps an email's content in a full page. All text must already be escaped. */
export function emailPage({
  preview,
  content,
  darkMode = false,
}: {
  /** The line inboxes show after the subject */
  preview: string;
  content: string;
  /** Invoices stay on white, like paper, so a sender's logo stays readable */
  darkMode?: boolean;
}): string {
  const scheme = darkMode ? "light dark" : "light";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="${scheme}" />
    <meta name="supported-color-schemes" content="${scheme}" />
    <style>
      @media (max-width: 480px) {
        .page { padding: 16px !important; }
        .panel { padding: 24px 20px !important; }
        .code { font-size: 38px !important; letter-spacing: 6px !important; }
        .half { display: block !important; width: 100% !important; padding: 0 0 20px !important; }
      }${
        darkMode
          ? `
      @media (prefers-color-scheme: dark) {
        body, .page { background: ${INK} !important; }
        .panel { background: #262628 !important; }
        .ink { color: #ffffff !important; }
        .muted { color: #a9a9b0 !important; }
      }`
          : ""
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#ffffff;">
    <div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td class="page" align="center" style="padding:32px 24px;background:#ffffff;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK};text-align:left;">
            <tr>
              <td>${content}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
