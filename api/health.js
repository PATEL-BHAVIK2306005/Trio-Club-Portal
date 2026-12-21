module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    ok: true,
    method: req.method,
    timestamp: new Date().toISOString(),
    smtpConfigured: {
      aws: Boolean(process.env.AWS_EMAIL_USER && process.env.AWS_EMAIL_PASS),
      techno: Boolean(process.env.TECHNO_EMAIL_USER && process.env.TECHNO_EMAIL_PASS),
      gdgoc: Boolean(process.env.GDGOC_EMAIL_USER && process.env.GDGOC_EMAIL_PASS),
      universal: Boolean(
        (process.env.EMAIL_USER || process.env.SMTP_USER) &&
        (process.env.EMAIL_PASS || process.env.SMTP_PASS)
      )
    },
    captchaSecretSet: Boolean(process.env.CAPTCHA_SECRET)
  });
};
