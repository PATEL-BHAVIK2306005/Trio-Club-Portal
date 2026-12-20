const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const Member = require('./models/Member');
const Branding = require('./models/Branding');
const seedMembers = require('./data/seedData');

const captchaNew = require('../api/captcha/new');
const captchaVerify = require('../api/captcha/verify');
const captchaAudio = require('../api/captcha/audio');
const sendEmailOtp = require('../api/auth/send-otp');
const verifyEmailOtp = require('../api/auth/verify-otp');
const sendOfferLetterApi = require('../api/send-offer-letter');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/aws_sbg_itmbu';

// Restricted CORS & Rate Limiting
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (
      !origin ||
      ALLOWED_ORIGINS.includes(origin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin) ||
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
    ) {
      return cb(null, true);
    }
    return cb(new Error(`CORS origin not allowed: ${origin}`));
  }
}));

const rateBuckets = new Map();
app.use((req, res, next) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + 60000 };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + 60000;
  }
  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  if (bucket.count > 120) return res.status(429).json({ success: false, error: 'Too many requests' });
  return next();
});

async function requireSupabaseRole(req, res, next, allowedRoles = ['admin', 'co_lead']) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Missing Authorization Bearer token' });
  }
  const token = authHeader.slice(7).trim();
  const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ success: false, error: 'Server Supabase configuration missing' });
  }
  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey }
    });
    if (!userRes.ok) return res.status(401).json({ success: false, error: 'Invalid token' });
    const user = await userRes.json();
    const profRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,status&limit=1`,
      { headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey } }
    );
    const profiles = profRes.ok ? await profRes.json() : [];
    const profile = Array.isArray(profiles) ? profiles[0] : null;
    if (!profile || profile.status !== 'active' || !allowedRoles.includes(profile.role)) {
      return res.status(403).json({ success: false, error: 'Forbidden: insufficient role permissions' });
    }
    req.authUser = user;
    req.authProfile = profile;
    return next();
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Auth verification failed' });
  }
}

app.use(express.json({ limit: '25mb' }));

// Serverless-compatible CAPTCHA, 2FA Email OTP, and Offer Letter SMTP routes
app.get('/api/captcha/new', (req, res) => captchaNew(req, res));
app.post('/api/captcha/verify', (req, res) => captchaVerify(req, res));
app.get('/api/captcha/audio', (req, res) => captchaAudio(req, res));
app.post('/api/auth/send-otp', (req, res) => sendEmailOtp(req, res));
app.post('/api/auth/verify-otp', (req, res) => verifyEmailOtp(req, res));
app.post('/api/send-offer-letter', (req, res) => sendOfferLetterApi(req, res));
app.use(express.urlencoded({ limit: '25mb', extended: true, parameterLimit: 100000 }));

// 1. Get all members (optionally filtered by organization, department, search)
app.get('/api/members', async (req, res) => {
  try {
    const { organization, department, search } = req.query;
    let query = {};
    if (organization) {
      query.organization = organization;
    }
    if (department && department !== 'All') {
      query.department = department;
    }
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }
    const members = await Member.find(query).sort({ createdAt: 1 });
    res.json({ success: true, count: members.length, data: members });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 2. Get member by ID
app.get('/api/members/:id', async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, error: 'Member not found' });
    }
    res.json({ success: true, data: member });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 3. Update member joining letter details
app.put('/api/members/:id', async (req, res) => {
  try {
    const member = await Member.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!member) {
      return res.status(404).json({ success: false, error: 'Member not found' });
    }
    res.json({ success: true, data: member });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// 4. Create new member
app.post('/api/members', async (req, res) => {
  try {
    const newMember = new Member(req.body);
    await newMember.save();
    res.status(201).json({ success: true, data: newMember });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// 5. Delete member
app.delete('/api/members/:id', async (req, res) => {
  try {
    const member = await Member.findByIdAndDelete(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, error: 'Member not found' });
    }
    res.json({ success: true, message: 'Member deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 6. Reseed Database endpoint (Gated to admin JWT + typed confirmation)
app.post('/api/seed', (req, res, next) => requireSupabaseRole(req, res, next, ['admin']), async (req, res) => {
  if (req.body?.confirmText !== 'RESEED_DATABASE') {
    return res.status(400).json({ success: false, error: 'Typed confirmation "RESEED_DATABASE" is required.' });
  }
  try {
    await Member.deleteMany({});
    const inserted = await Member.insertMany(seedMembers);
    res.json({
      success: true,
      message: `Database reseeded with ${inserted.length} members by ${req.authUser?.email}!`,
      data: inserted
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 7. Stats & Departments summary
app.get('/api/stats', async (req, res) => {
  try {
    const total = await Member.countDocuments();
    const departmentBreakdown = await Member.aggregate([
      { $group: { _id: '$department', count: { $sum: 1 } } }
    ]);
    res.json({ success: true, total, departmentBreakdown });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==========================================
// 8. BRANDING, LOGOS & SIGNATURE VAULT ROUTES
// ==========================================

// Get all branding configurations or by organization
app.get('/api/branding', async (req, res) => {
  try {
    const { organization } = req.query;
    let query = {};
    if (organization) {
      query.organization = organization;
    }
    const brandings = await Branding.find(query);
    res.json({ success: true, count: brandings.length, data: brandings });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get branding for a specific organization (e.g., 'AWS_SBG', 'TECHNO_LAB', 'GLOBAL')
app.get('/api/branding/:organization', async (req, res) => {
  try {
    const org = req.params.organization;
    const branding = await Branding.findOne({ organization: org });
    if (!branding) {
      return res.status(404).json({ success: false, message: `No custom branding found for ${org}` });
    }
    res.json({ success: true, data: branding });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Save / Upsert branding for a specific organization
app.post('/api/branding/:organization', async (req, res) => {
  try {
    const org = req.params.organization;
    const {
      itmbuLogo,
      clubLogo,
      organizerSignatureImage,
      advisorSignatureImage,
      mentorSignatureImage,
      config
    } = req.body;

    const updated = await Branding.findOneAndUpdate(
      { organization: org },
      {
        $set: {
          organization: org,
          itmbuLogo,
          clubLogo,
          organizerSignatureImage,
          advisorSignatureImage,
          mentorSignatureImage,
          config,
          updatedAt: new Date()
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({
      success: true,
      message: `Branding assets successfully stored in MongoDB Compass for ${org}!`,
      data: updated
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 9. Send Offer Letter via Multi-Tenant Nodemailer Engine
app.post('/api/send-offer-letter', async (req, res) => {
  try {
    const {
      recipientEmail,
      recipientName,
      clubId,
      clubName,
      senderEmail,
      letterRefId,
      roleType,
      designation,
      department,
      tenure,
      subject,
      htmlBody
    } = req.body;

    if (!recipientEmail) {
      return res.status(400).json({ success: false, error: 'Recipient email is required' });
    }

    // Determine official club sender & credentials
    const clientPass = (req.body.appPassword || '').replace(/\s+/g, '');
    const masterPass = clientPass || process.env.AWS_EMAIL_PASS || process.env.EMAIL_PASS || process.env.SMTP_PASS || '';
    const masterUser = process.env.AWS_EMAIL_USER || process.env.EMAIL_USER || 'aws.itmbu@gmail.com';

    let officialSender = senderEmail;
    let authUser = '';
    let authPass = '';

    if (clubId === 'AWS_SBG') {
      officialSender = senderEmail || 'aws.itmbu@gmail.com';
      authUser = process.env.AWS_EMAIL_USER || officialSender || masterUser;
      authPass = clientPass || process.env.AWS_EMAIL_PASS || masterPass;
    } else if (clubId === 'TECHNO_LAB') {
      officialSender = senderEmail || 'technolabclub25@gmail.com';
      authUser = process.env.TECHNO_EMAIL_USER || officialSender || masterUser;
      authPass = clientPass || process.env.TECHNO_EMAIL_PASS || masterPass;
    } else {
      officialSender = senderEmail || 'gdgoc.itmbu@gmail.com';
      authUser = process.env.GDGOC_EMAIL_USER || officialSender || masterUser;
      authPass = clientPass || process.env.GDGOC_EMAIL_PASS || masterPass;
    }

    const emailSubject = subject || `Official Appointment & Joining Letter | ${clubName || 'ITMBU Student Chapter'} [${letterRefId || '2026'}]`;

    // Prepare PDF attachment if base64 provided
    const attachments = [];
    if (req.body.pdfBase64) {
      try {
        const cleanBase64 = req.body.pdfBase64.replace(/^data:application\/pdf;.*?base64,/, '').replace(/^data:.*?;base64,/, '');
        const pdfBuffer = Buffer.from(cleanBase64, 'base64');
        const safeName = (recipientName || 'Candidate').replace(/[^a-zA-Z0-9_-]/g, '_');
        attachments.push({
          filename: `Official_Joining_Letter_${safeName}_${letterRefId || '2026'}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        });
      } catch (pdfErr) {
        console.warn('[PDF Attachment Buffer Warning]:', pdfErr.message);
      }
    }

    // Dispatch via Nodemailer if password available
    let smtpDispatched = false;
    let smtpMessageId = null;
    let smtpError = null;

    if (authPass) {
      try {
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            user: authUser,
            pass: authPass.replace(/\s+/g, '') // sanitize 16-char app passwords
          }
        });

        const mailOptions = {
          from: `"${clubName || 'ITMBU Student Chapter'}" <${authUser}>`,
          to: recipientEmail,
          subject: emailSubject,
          html: htmlBody,
          attachments: attachments
        };

        const info = await transporter.sendMail(mailOptions);

        smtpDispatched = true;
        smtpMessageId = info.messageId;
      } catch (err) {
        smtpError = err.message;
        console.warn(`[Nodemailer Dispatch Warning for ${officialSender}]:`, err.message);
      }
    }

    res.json({
      success: true,
      message: smtpDispatched 
        ? `Offer Letter email successfully delivered to ${recipientEmail} from ${authUser}`
        : (authPass 
            ? `SMTP Error: ${smtpError || 'Failed to authenticate'}`
            : `Offer letter logged and prepared for ${recipientEmail}. Add Gmail App Password to .env for direct automated dispatch.`),
      dispatched: smtpDispatched,
      messageId: smtpMessageId,
      sender: authUser || officialSender,
      recipient: recipientEmail,
      error: smtpError,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error('Email dispatch error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      error: 'Image file size is too large. Please upload an image under 50MB.'
    });
  }
  console.error('API Error:', err);
  res.status(500).json({ success: false, error: err.message || 'Internal Server Error' });
});

// Connect to MongoDB & Start Server
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log(`Connected to MongoDB: ${MONGODB_URI}`);
    app.listen(PORT, () => {
      console.log(`AWS SBG ITMBU API Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.warn(`MongoDB connection notice: ${err.message}`);
    console.warn('API Server will still start and serve fallback data when needed.');
    app.listen(PORT, () => {
      console.log(`API Server running on port ${PORT} (MongoDB offline mode)`);
    });
  });
