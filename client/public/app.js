(function () {
  const $ = (s) => document.querySelector(s);
  const app = $("#app");

  let socket;
  let device;
  let sendTransport;
  let recvTransport;
  let roomId;
  let password;
  let peerName;
  let localStream;
  let peers = new Map();
  let micEnabled = true;
  let camEnabled = true;

  function toast(msg) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function showLanding() {
    const params = new URLSearchParams(location.search);
    const prefillRoom = params.get("room") || "";

    app.innerHTML = `<div class="landing">
      <h1>XkMeeting</h1>
      <div class="landing-actions">
        <button class="btn btn-primary" id="btn-create">发起会议</button>
        <button class="btn btn-secondary" id="btn-join">加入会议</button>
      </div>
      ${
        prefillRoom
          ? `<div class="join-form" id="join-form">
        <input class="input" id="input-room" value="${prefillRoom}" readonly />
        <input class="input" id="input-name" placeholder="你的名字" maxlength="20" />
        <button class="btn btn-primary" id="btn-join-room">加入会议</button>
      </div>`
          : ""
      }
    </div>`;

    $("#btn-create")?.addEventListener("click", createRoom);
    $("#btn-join")?.addEventListener("click", () => showJoinForm());
    $("#btn-join-room")?.addEventListener("click", () => {
      const nameInput = $("#input-name");
      if (!nameInput.value.trim()) return toast("请输入名字");
      peerName = nameInput.value.trim();
      showPasswordModal(prefillRoom);
    });
  }

  function showJoinForm() {
    app.innerHTML = `<div class="landing">
      <h1>XkMeeting</h1>
      <div class="join-form">
        <input class="input" id="input-room" placeholder="房间号 (6位)" maxlength="6" />
        <input class="input" id="input-name" placeholder="你的名字" maxlength="20" />
        <button class="btn btn-primary" id="btn-submit">下一步</button>
        <button class="btn btn-secondary" id="btn-back">返回</button>
      </div>
    </div>`;

    $("#btn-submit").addEventListener("click", () => {
      const room = $("#input-room").value.trim();
      const name = $("#input-name").value.trim();
      if (!room) return toast("请输入房间号");
      if (!name) return toast("请输入名字");
      peerName = name;
      showPasswordModal(room);
    });
    $("#btn-back").addEventListener("click", showLanding);
  }

  function showPasswordModal(rid) {
    const wrapper = document.createElement("div");
    wrapper.className = "modal-overlay";
    wrapper.innerHTML = `<div class="modal">
      <h2>输入会议密码</h2>
      <input class="input" id="modal-pwd" placeholder="4位数字密码" maxlength="4" type="text" inputmode="numeric" pattern="[0-9]*" />
      <div class="error-msg" id="modal-error" style="display:none"></div>
      <div class="modal-actions">
        <button class="btn btn-secondary" id="modal-cancel">取消</button>
        <button class="btn btn-primary" id="modal-confirm">加入</button>
      </div>
    </div>`;
    document.body.appendChild(wrapper);

    const pwdInput = wrapper.querySelector("#modal-pwd");
    const errEl = wrapper.querySelector("#modal-error");

    wrapper
      .querySelector("#modal-cancel")
      .addEventListener("click", () => wrapper.remove());

    function doJoin() {
      const pwd = pwdInput.value.trim();
      if (!pwd) return;
      errEl.style.display = "none";
      fetch(`/api/rooms/${rid}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwd }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.error) {
            errEl.textContent = data.error;
            errEl.style.display = "block";
            return;
          }
          roomId = rid;
          password = pwd;
          wrapper.remove();
          startMeeting();
        });
    }

    wrapper.querySelector("#modal-confirm").addEventListener("click", doJoin);
    pwdInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") doJoin();
    });
    pwdInput.focus();
  }

  async function createRoom() {
    try {
      const res = await fetch("/api/rooms", { method: "POST" });
      const data = await res.json();
      roomId = data.roomId;
      password = data.password;
      peerName = "Host";

      const url = `${location.origin}/?room=${roomId}`;
      await navigator.clipboard.writeText(url);
      toast("房间已创建，链接已复制");
      startMeeting();
    } catch (err) {
      toast("创建失败");
    }
  }

  async function startMeeting() {
    app.innerHTML = `<div class="room-info">
      <span>房间号: <strong>${roomId}</strong></span>
      <span>密码: <strong>${password}</strong></span>
      <button class="copy-link" id="btn-copy-link">复制邀请链接</button>
    </div>
    <div class="grid" id="grid">
      <div class="video-card" id="local-card">
        <video id="local-video" autoplay playsinline muted></video>
        <div class="label">${peerName} (我)</div>
      </div>
    </div>
    <div class="controls">
      <button class="ctrl-btn" id="btn-mic" title="麦克风">&#127908;</button>
      <button class="ctrl-btn" id="btn-cam" title="摄像头">&#128247;</button>
      <button class="ctrl-btn leave" id="btn-leave">离开</button>
    </div>`;

    $("#btn-mic").addEventListener("click", toggleMic);
    $("#btn-cam").addEventListener("click", toggleCam);
    $("#btn-leave").addEventListener("click", leaveMeeting);
    $("#btn-copy-link").addEventListener("click", () => {
      navigator.clipboard.writeText(`${location.origin}/?room=${roomId}`);
      toast("链接已复制");
    });

    socket = io();

    socket.on("connect", async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        localStream = stream;
        $("#local-video").srcObject = stream;

        device = new mediasoupClient.Device();
        const { routerRtpCapabilities } = await socketRequest("join", {
          roomId,
          password,
          name: peerName,
        });
        await device.load({ routerRtpCapabilities });

        await createSendTransport();
      } catch (err) {
        toast(err.message || "加入失败");
      }
    });

    socket.on("peer-joined", ({ peerId, name }) => {
      peers.set(peerId, { name, consumers: new Map(), container: null });
      addPeerCard(peerId, name);
    });

    socket.on("peer-left", ({ peerId }) => {
      const peer = peers.get(peerId);
      if (peer) {
        peer.consumers.forEach((c) => c.close());
        peer.container?.remove();
        peers.delete(peerId);
      }
    });

    socket.on("new-producer", async ({ producerId, peerId, kind }) => {
      const peer = peers.get(peerId);
      if (!peer || !recvTransport) return;

      if (!peer.container) addPeerCard(peerId, peer.name);

      try {
        const consumer = await consume(producerId, kind);
        if (consumer) {
          peer.consumers.set(consumer.id, consumer);
          if (kind === "video" && peer.container) {
            replaceWithVideo(peer.container, consumer.track);
          } else if (kind === "audio" && peer.container) {
            const stream = new MediaStream([consumer.track]);
            const audio = document.createElement("audio");
            audio.srcObject = stream;
            audio.autoplay = true;
            peer.container.appendChild(audio);
          }
        }
      } catch (e) {
        // ignore consume errors
      }
    });
  }

  function addPeerCard(peerId, name) {
    const peer = peers.get(peerId);
    const card = document.createElement("div");
    card.className = "video-card";
    card.id = `peer-${peerId}`;
    card.innerHTML = `<div class="no-video">${name[0]?.toUpperCase() || "?"}</div>
      <div class="label">${name}</div>`;
    const grid = $("#grid");
    if (grid) {
      grid.appendChild(card);
      if (peer) peer.container = card;
    }
  }

  function replaceWithVideo(container, track) {
    const stream = new MediaStream([track]);
    const video = document.createElement("video");
    video.autoplay = true;
    video.playsinline = true;
    video.srcObject = stream;
    video.onloadedmetadata = () => video.play().catch(() => {});
    const noVideo = container.querySelector(".no-video");
    if (noVideo) noVideo.remove();
    container.insertBefore(video, container.firstChild);
    return video;
  }

  async function socketRequest(event, data) {
    return new Promise((resolve, reject) => {
      socket.emit(event, data, (res) => {
        if (res?.error) reject(new Error(res.error));
        else resolve(res);
      });
    });
  }

  async function createSendTransport() {
    const info = await socketRequest("create-transport", {});

    sendTransport = device.createSendTransport(info);

    sendTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
      socket.emit(
        "connect-transport",
        { transportId: sendTransport.id, dtlsParameters },
        (res) => {
          if (res?.error) errback(new Error(res.error));
          else callback();
        },
      );
    });

    sendTransport.on(
      "produce",
      ({ kind, rtpParameters }, callback, errback) => {
        socket.emit(
          "produce",
          { transportId: sendTransport.id, kind, rtpParameters },
          (res) => {
            if (res?.error) errback(new Error(res.error));
            else callback({ id: res.id });
          },
        );
      },
    );

    sendTransport.on("connectionstatechange", (state) => {
      if (state === "connected") createRecvTransport();
    });

    for (const track of localStream.getTracks()) {
      sendTransport.produce({ track });
    }
  }

  async function createRecvTransport() {
    const info = await socketRequest("create-transport", {});

    recvTransport = device.createRecvTransport(info);

    recvTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
      socket.emit(
        "connect-transport",
        { transportId: recvTransport.id, dtlsParameters },
        (res) => {
          if (res?.error) errback(new Error(res.error));
          else callback();
        },
      );
    });
  }

  async function consume(producerId, kind) {
    const data = await socketRequest("consume", {
      transportId: recvTransport.id,
      producerId,
      rtpCapabilities: device.rtpCapabilities,
    });
    const consumer = await recvTransport.consume({
      id: data.id,
      producerId: data.producerId,
      kind: data.kind,
      rtpParameters: data.rtpParameters,
    });
    await socketRequest("resume-consumer", { consumerId: consumer.id });
    return consumer;
  }

  function toggleMic() {
    const track = localStream?.getAudioTracks()[0];
    if (!track) return;
    micEnabled = !micEnabled;
    track.enabled = micEnabled;
    $("#btn-mic").classList.toggle("off", !micEnabled);
  }

  function toggleCam() {
    const track = localStream?.getVideoTracks()[0];
    if (!track) return;
    camEnabled = !camEnabled;
    track.enabled = camEnabled;
    $("#btn-cam").classList.toggle("off", !camEnabled);
  }

  function leaveMeeting() {
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
    }
    if (sendTransport) sendTransport.close();
    if (recvTransport) recvTransport.close();
    if (socket) socket.disconnect();
    peers.clear();
    location.reload();
  }

  showLanding();
})();
