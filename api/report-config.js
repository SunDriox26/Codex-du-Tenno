// Expose only explicitly configured public URLs, never Sebastian credentials.
function publicUrl(value, paths) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password ||
        url.search || url.hash || !paths.includes(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export default function reportConfig(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  return res.status(200).json({
    endpoint: publicUrl(process.env.REPORT_SERVICE_URL, ['/api/report']),
    form: publicUrl(process.env.REPORT_FORM_URL, ['/signalement', '/signalement.html']),
  });
}
