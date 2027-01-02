# Nexus Messages — call no longer ends when the other person answers

## What was wrong
Several races could kill a call right after it was answered:

1. **ICE-restart nudges at 5/12/18s** restarted ICE while the route was
   still being checked. A restart changes the ICE credentials and throws
   away connectivity checks that were about to succeed, so answered calls
   sat on "connecting" and then the 25s watchdog failed the call and sent
   `end` to the other side.
2. **Duplicate answer/offer** (WebSocket + SSE + polling overlap, or a
   double-tap on Accept building two peer connections): applying a second
   answer in `stable` state threw, and the recovery asked for an ICE
   restart that tore down the just-answered route. A replayed copy of the
   original offer was re-answered the same way.
3. **Signal replay**: the polling watermark was not advanced by live
   WebSocket/SSE signals and the dedupe set was cleared wholesale at 500,
   so a WS drop could replay this call's ring/offer/end signals.
4. **Stale peer-connection events** referenced the global `pc`, so a
   torn-down connection's `failed` event could act on the next call.
5. **Async accept/start races**: hanging up (or the caller hanging up)
   while mic permission/SDP was in flight could resurrect an ended call;
   the caller's 60s no-answer timer also was not cleared until the answer
   SDP arrived.

## Fix (public/messages.js)
- Callee sends `accept {answered:true}` the moment Accept is tapped;
  caller clears the no-answer timer and shows "Answered — connecting…".
- ICE restart only on failure/disconnect or a genuine stall (no remote
  candidates / no progress for 12s), throttled; watchdog nudges at
  12/30/45s and an answered call gets 60s before failing honestly.
  Brief disconnects get 6s to heal before a restart.
- Duplicate answers ignored unless `have-local-offer`; replayed original
  offers ignored (only flagged ICE-restart/camera re-offers renegotiate);
  same guards in group mesh.
- Double-tap Accept/Call guards; generation tokens so an in-flight
  start/accept/group-join that finishes after hangup stays ended and
  stops its tracks.
- Peer-connection handlers check identity; group peer timers check entry
  identity and are cleared on end; group watchdog 20s, progress-aware.
- Poll watermark advances on every live signal; dedupe evicts oldest
  instead of clearing all.
- Camera-on during/after a call is identity-checked; camera track is
  dropped if the call ended while permission was pending.

## Tests
Simulated-signaling harness (fake RTCPeerConnection + DOM stub, real
messages.js): 19/19 pass — caller offer, accept/answer, duplicate answer
ignored with no restart signal, connected stays connected, replay dedupe,
ring+offer merge, double-accept = one pc/one answer, replayed offer
ignored, end-during-accept stays ended, stale pc event ignored, camera
on/off mid-call, group ring/accept/duplicate-answer/end.
`node --check` clean. No real browser/two-network call in the VM: after
deploy, check a real answered voice + video call, camera-on mid-call,
and a group call.

Honest limit unchanged: without a TURN relay (`NEXUS_TURN_*` env in
Render), strict symmetric-NAT/firewall pairs can still fail to connect —
now after a full minute of trying, with Retry, instead of ending right
after answer.

## Upload
Extract the patch: root file (`UPDATES-CALL-ANSWER-FIX.md`) →
https://github.com/MPoondla/NEXUS-2.0/upload/main — commit.
Open extracted `public`, select its **contents (not the folder)** →
https://github.com/MPoondla/NEXUS-2.0/upload/main/public — commit.
Wait for Render, Ctrl+Shift+R / reopen installed app.
No older patch after this.
