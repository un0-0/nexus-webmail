const express = require('express');
const session = require('express-session');
const { ImapFlow } = require('imapflow');
const nodemailer = require('nodemailer');
const { simpleParser } = require('mailparser');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'nexus-local-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 4 } // 4h
}));

function requireAuth(req, res, next) {
  if (!req.session.creds) return res.status(401).json({ error: 'not_authenticated' });
  next();
}

// -------- presets pour éviter de chercher les hôtes IMAP/SMTP --------
const PRESETS = {
  gmail: { imapHost: 'imap.gmail.com', imapPort: 993, smtpHost: 'smtp.gmail.com', smtpPort: 465 },
  outlook: { imapHost: 'outlook.office365.com', imapPort: 993, smtpHost: 'smtp.office365.com', smtpPort: 587 },
  yahoo: { imapHost: 'imap.mail.yahoo.com', imapPort: 993, smtpHost: 'smtp.mail.yahoo.com', smtpPort: 465 }
};
app.get('/api/presets', (req, res) => res.json(PRESETS));

// -------- connexion --------
app.post('/api/login', async (req, res) => {
  const { email, password, imapHost, imapPort, smtpHost, smtpPort } = req.body;
  if (!email || !password || !imapHost || !smtpHost) {
    return res.status(400).json({ error: 'missing_fields' });
  }
  const creds = {
    email, password,
    imapHost, imapPort: Number(imapPort) || 993,
    smtpHost, smtpPort: Number(smtpPort) || 465
  };
  // on vérifie que la connexion IMAP fonctionne vraiment avant d'accepter
  const client = new ImapFlow({
    host: creds.imapHost,
    port: creds.imapPort,
    secure: true,
    auth: { user: creds.email, pass: creds.password },
    logger: false
  });
  try {
    await client.connect();
    await client.logout();
  } catch (err) {
    return res.status(401).json({ error: 'auth_failed', detail: err.message });
  }
  req.session.creds = creds;
  res.json({ ok: true, email: creds.email });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/me', (req, res) => {
  if (!req.session.creds) return res.json({ authenticated: false });
  res.json({ authenticated: true, email: req.session.creds.email });
});

// -------- lister les messages (vrai IMAP) --------
app.get('/api/messages', requireAuth, async (req, res) => {
  const creds = req.session.creds;
  const client = new ImapFlow({
    host: creds.imapHost, port: creds.imapPort, secure: true,
    auth: { user: creds.email, pass: creds.password }, logger: false
  });
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    const messages = [];
    try {
      const status = client.mailbox;
      const total = status.exists;
      const start = Math.max(1, total - 29); // 30 derniers messages
      for await (const msg of client.fetch(`${start}:${total}`, { envelope: true, flags: true, uid: true })) {
        messages.push({
          uid: msg.uid,
          from: msg.envelope.from?.[0]?.address || 'inconnu',
          fromName: msg.envelope.from?.[0]?.name || msg.envelope.from?.[0]?.address || 'inconnu',
          subject: msg.envelope.subject || '(sans objet)',
          date: msg.envelope.date,
          seen: msg.flags.has('\\Seen')
        });
      }
    } finally {
      lock.release();
    }
    await client.logout();
    messages.reverse();
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ error: 'imap_error', detail: err.message });
  }
});

// -------- lire un message précis --------
app.get('/api/messages/:uid', requireAuth, async (req, res) => {
  const creds = req.session.creds;
  const uid = Number(req.params.uid);
  const client = new ImapFlow({
    host: creds.imapHost, port: creds.imapPort, secure: true,
    auth: { user: creds.email, pass: creds.password }, logger: false
  });
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    let result = null;
    try {
      const raw = await client.download(uid, undefined, { uid: true });
      const parsed = await simpleParser(raw.content);
      result = {
        subject: parsed.subject,
        from: parsed.from?.text,
        to: parsed.to?.text,
        date: parsed.date,
        text: parsed.text,
        html: parsed.html || null
      };
      await client.messageFlagsAdd({ uid }, ['\\Seen'], { uid: true });
    } finally {
      lock.release();
    }
    await client.logout();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'imap_error', detail: err.message });
  }
});

// -------- envoyer un vrai email (SMTP) --------
app.post('/api/send', requireAuth, async (req, res) => {
  const creds = req.session.creds;
  const { to, subject, text } = req.body;
  if (!to || !subject) return res.status(400).json({ error: 'missing_fields' });

  const transporter = nodemailer.createTransport({
    host: creds.smtpHost,
    port: creds.smtpPort,
    secure: creds.smtpPort === 465,
    auth: { user: creds.email, pass: creds.password }
  });

  try {
    const info = await transporter.sendMail({
      from: creds.email,
      to,
      subject,
      text
    });
    res.json({ ok: true, messageId: info.messageId });
  } catch (err) {
    res.status(500).json({ error: 'smtp_error', detail: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Nexus webmail lancé sur http://localhost:${PORT}`);
});
