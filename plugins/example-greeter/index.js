export default function initPlugin(api) {
  api.registerCommand('halo', async ({ senderName }) => {
    const cfg = api.getConfig();
    const prefix = String(cfg.greeting || 'Halo dari plugin terbuka CUYARA Core!');
    const stamp = cfg.includeTimestamp ? ` (${new Date().toISOString()})` : '';
    return `${prefix} Selamat datang ${senderName || 'Operator'}${stamp}`;
  });
}
