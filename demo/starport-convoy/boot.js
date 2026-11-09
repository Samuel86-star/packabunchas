// A failed module/asset request must leave a usable retry action rather than an empty screen.
try {
  await import('./play.js');
  document.getElementById('boot-status').hidden = true;
} catch (error) {
  const panel = document.getElementById('boot-status');
  panel.firstChild.textContent =
    '星港暂时没能打开。请检查连接后再试，已保存的路线不会被清除。';
  document.getElementById('boot-retry').hidden = false;
  console.error('Starport could not start:', error);
}
