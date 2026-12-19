/**
 * Serverless Figma REST API Proxy (keeps FIGMA_TOKEN strictly server-side).
 * Accepts POST { url, format: 'png' | 'svg', scale: 2, includeStyles: boolean }
 */

function parseFigmaUrl(figmaUrl) {
  try {
    const parsed = new URL(figmaUrl);
    const match = parsed.pathname.match(/\/(?:file|design)\/([a-zA-Z0-9]+)/);
    const fileKey = match ? match[1] : null;
    const nodeIdRaw = parsed.searchParams.get('node-id');
    const nodeId = nodeIdRaw ? nodeIdRaw.replace('-', ':') : null;
    return { fileKey, nodeId };
  } catch {
    return { fileKey: null, nodeId: null };
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = process.env.FIGMA_TOKEN;
  if (!token) {
    return res.status(501).json({
      error: 'FIGMA_TOKEN is not configured on the server. Add FIGMA_TOKEN to your environment variables.'
    });
  }

  const { url, format = 'png', scale = 2 } = req.body || {};
  const { fileKey, nodeId } = parseFigmaUrl(url || '');

  if (!fileKey) {
    return res.status(400).json({ error: 'Invalid Figma URL. Paste a valid /file/ or /design/ URL.' });
  }

  try {
    const fileResp = await fetch(`https://api.figma.com/v1/files/${fileKey}?depth=2`, {
      headers: { 'X-Figma-Token': token }
    });
    if (!fileResp.ok) {
      const txt = await fileResp.text();
      return res.status(fileResp.status).json({ error: `Figma API error: ${txt}` });
    }
    const fileData = await fileResp.json();

    // Determine node IDs to export
    let targetIds = [];
    if (nodeId) {
      targetIds = [nodeId];
    } else {
      const firstPage = fileData.document?.children?.[0];
      targetIds = (firstPage?.children || []).slice(0, 6).map(n => n.id);
    }

    if (targetIds.length === 0) {
      return res.status(404).json({ error: 'No exportable frames found in this Figma file.' });
    }

    const imgResp = await fetch(
      `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(targetIds.join(','))}&format=${format}&scale=${scale}`,
      { headers: { 'X-Figma-Token': token } }
    );
    const imgData = await imgResp.json();

    const frames = targetIds
      .map(id => ({
        id,
        imageUrl: imgData.images?.[id] || null
      }))
      .filter(f => Boolean(f.imageUrl));

    // Extract optional color styles if present
    const styleTokens = Object.values(fileData.styles || {})
      .slice(0, 8)
      .map(s => ({ name: s.name, type: s.styleType }));

    return res.status(200).json({
      fileName: fileData.name || 'Figma Design',
      frames,
      styleTokens,
      notice: 'Text layers inside Figma frames are exported as raster/vector images and are not editable as Word text.'
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch Figma frames.' });
  }
};
