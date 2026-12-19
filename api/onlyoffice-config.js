const crypto = require('crypto');

function base64Url(obj) {
  return Buffer.from(JSON.stringify(obj))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signJwt(payload, secret) {
  const header = base64Url({ alg: 'HS256', typ: 'JWT' });
  const body = base64Url(payload);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.ONLYOFFICE_JWT_SECRET;
  const serverUrl = process.env.ONLYOFFICE_SERVER_URL || process.env.VITE_ONLYOFFICE_URL;

  if (!secret || !serverUrl) {
    return res.status(501).json({
      error: 'ONLYOFFICE_JWT_SECRET or ONLYOFFICE_SERVER_URL not configured on server.'
    });
  }

  const { documentId = 'doc-1', title = 'Document.docx', fileUrl = '', userName = 'Member' } = req.body || {};

  const payload = {
    document: {
      fileType: 'docx',
      key: `${documentId}-${Date.now()}`,
      title,
      url: fileUrl
    },
    documentType: 'word',
    editorConfig: {
      mode: 'edit',
      user: { id: userName, name: userName }
    }
  };

  const token = signJwt(payload, secret);
  return res.status(200).json({ ...payload, token, serverUrl });
};
