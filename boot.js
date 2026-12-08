/* ============================================================
   BOOT — reconnect to previous room, or fall back to home.
   Verbose logging so we can trace reload behavior.
   ============================================================ */

const BOOT_LOG = true;
function blog(...a){
  if (BOOT_LOG) console.log('%c[boot]', 'color:#4a9eff;font-weight:700', ...a);
}

(async function boot(){
  blog('starting…');
  blog('me.id =', me.id);
  blog('me.roomId =', me.roomId);
  blog('db ready?', !!db);

  // Preload avatars untuk performa lebih baik
  if (window.preloadAvatars) {
    blog('preloading avatars…');
    window.preloadAvatars();
  }

  render();

  if (!db) { blog('no db — home'); return; }
  if (!me.roomId){ blog('no roomId — home'); return; }

  try {
    const snap = await db.ref('games/' + me.roomId).once('value');

    blog('room snapshot exists?', snap.exists());

    if (!snap.exists()){
      blog('room is gone → clearing session');
      me.roomId = null;
      saveIdentity();
      render();
      return;
    }

    const data = snap.val();
    const stillInRoom = data.players && data.players[me.id];
    blog('players present?', !!data.players);
    blog('my player record?', !!stillInRoom, stillInRoom);
    blog('room.game exists?', !!data.game);
    blog('host is me?', data.hostId === me.id);

    if (!stillInRoom){
      blog('I was removed → clearing session');
      me.roomId = null;
      saveIdentity();
      render();
      return;
    }

    blog('reattaching presence + listener');
    watchConnectionState();
    startPresenceTracking(me.roomId, me.id);
    attachRoomListener(me.roomId);

  } catch (e) {
    console.error('boot reconnect failed:', e);
    me.roomId = null;
    saveIdentity();
    render();
  }
})();