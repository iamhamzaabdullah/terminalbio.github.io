/* Closes the usual ways into the page source: the right-click menu and the developer-tools
   shortcuts. It is a deterrent. A browser always receives the code it runs, so nothing secret
   belongs in these pages. Text fields keep their menu, so paste and spelling still work. */
(() => {
  const field = t => t && t.closest && t.closest('input,textarea,select,[contenteditable]');
  addEventListener('contextmenu', e => { if (!field(e.target)) e.preventDefault(); }, true);
  addEventListener('keydown', e => {
    const k = (e.code || '').replace('Key', ''), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F12' || (mod && (e.shiftKey || e.altKey) && ['I', 'J', 'C', 'K', 'E'].includes(k)) || (mod && k === 'U')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
