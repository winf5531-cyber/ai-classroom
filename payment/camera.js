// SPDX-License-Identifier: AGPL-3.0-only
import { drawCrop, forget, frameOf, prepareNetworks, readFace, similarity } from './face-compare.js';
import { accessHint, cameraAccess, cameraList, cameraPermissionLabel, cameraPlatform, cameraRequest, preferredCamera } from './webcam.js?v=4';

const byId = id => document.getElementById(id);
const shutdown = stream => stream?.getTracks().forEach(track => track.stop());
const unavailable = '얼굴 분석을 준비하지 못했어요. 새로고침하거나 그림으로 체험해 보세요.';

function cameraProblem(error) {
  if (error.name === 'NotFoundError') return '연결된 카메라가 없어요. 웹캠을 연결한 뒤 다시 시도해 주세요.';
  if (error.name === 'NotReadableError') return '카메라를 열 수 없어요. 카메라를 쓰는 다른 앱을 닫아 보세요.';
  return '웹캠을 시작하지 못했어요. 브라우저와 카메라 연결을 확인하세요.';
}

export function createCamera({ onRegister, onPayment, onReset, onGesture }) {
  const layout = byId('camera-mode').content.cloneNode(true);
  document.querySelector('.panel.people').replaceWith(layout.querySelector('.live-people'));
  document.body.append(layout);
  const dialog = byId('capture');
  const video = byId('preview');
  const choice = byId('camera-device');
  const help = byId('camera-help');
  const guideToggle = byId('apple-camera-toggle');
  const guideSteps = byId('apple-camera-steps');
  function showGuide(open) {
    guideToggle.setAttribute('aria-expanded', String(open));
    guideSteps.hidden = !open;
  }
  guideToggle.addEventListener('click', () => showGuide(guideSteps.hidden));
  const request = byId('permission-request');
  const platform = cameraPlatform(navigator);
  const appleMobile = platform === 'ios' || platform === 'ios-chrome';
  byId('safari-help').hidden = platform === 'ios-chrome';
  if (platform === 'ios') byId('suggested-browser').textContent = 'Safari';
  let accessFailed = false;
  let access, accessVersion = 0;
  const file = byId('local-file');
  const reference = byId('reference-photo');
  const take = byId('take-photo');
  const status = byId('register-status');
  const hint = byId('camera-status');
  let registered, stream, task, action;
  // Invalidate any pending permission request, file decode or inference on cancel.
  let version = 0;

  function stop() {
    const previous = stream;
    stream = null;
    video.srcObject = null;
    shutdown(previous);
    byId('viewfinder').classList.remove('streaming');
    take.disabled = true;
  }

  function close() {
    version++;
    stop();
    accessVersion++;
    access?.removeEventListener?.('change', accessChanged);
    access = null;
    accessFailed = false;
    request.replaceChildren();
    showGuide(false);
    help.open = false;
    if (dialog.open) dialog.close();
  }

  function working(busy) {
    byId('file-button').disabled = busy;
    byId('register-camera').disabled = busy;
  }

  function clear() {
    close();
    file.value = '';
    registered?.fill(0);
    registered = null;
    forget(reference);
    reference.hidden = byId('clear-face').hidden = true;
    byId('reference-icon').removeAttribute('hidden');
    byId('register-actions').hidden = false;
    byId('register-title').textContent = '내 얼굴 등록';
    status.textContent = '얼굴이 정면으로 나온 내 사진을 사용하세요.';
    working(false);
    listChoices([], '');
  }

  function problem(text, showHelp = false) {
    stop();
    dialog.classList.add('has-problem');
    hint.textContent = text;
    byId('camera-browser').hidden = !showHelp;
    if (showHelp) help.open = true;
    action = 'retry';
    take.textContent = '다시 시도';
    take.disabled = false;
    renderAccess();
  }

  function updatePicker() {
    const state = access?.state;
    const blocked = !stream && (state === 'denied' || state === 'blocked');
    if (blocked || (!choice.value && choice.length < 2)) {
      let text = '목록 확인 불가';
      if (action === 'opening') text = '카메라 확인 중';
      else if (stream) text = stream.getVideoTracks()[0]?.label || '사용 중인 카메라';
      else if (state === 'blocked') text = '이 창에서 사용 불가';
      else if (state === 'denied' || state === 'prompt') text = '권한 허용 후 선택';
      choice.replaceChildren(new Option(text, ''));
    }
    choice.disabled = choice.length < 2 || action === 'opening' || action === 'processing';
  }

  function listChoices(cameras, selected) {
    choice.replaceChildren(...cameras.map(d => new Option(d.label, d.deviceId)));
    if (selected && cameras.some(d => d.deviceId === selected)) choice.value = selected;
    else if (cameras.length > 1) {
      const placeholder = new Option('카메라 선택', '', true, true);
      placeholder.disabled = true;
      choice.add(placeholder, 0);
    }
    updatePicker();
  }

  function requestControl(state) {
    const id = version;
    const live = () => id === version && dialog.open && action === 'retry';
    if (window.isSecureContext && navigator.mediaDevices?.getUserMedia) {
      const deviceId = choice.value;
      const control = cameraRequest({
        deviceId,
        onTrack(track) {
          if (!live()) return track.stop();
          openStream(deviceId, new MediaStream([track]));
        },
        onError(error) {
          if (!live()) return;
          hint.textContent = error?.name === 'NotReadableError' ? cameraProblem(error)
            : accessHint(access?.state);
          refreshSettings();
        },
        onCancel() {
          if (live()) hint.textContent = '권한 요청을 취소했어요. 준비되면 다시 시도하세요.';
        }
      });
      if (control) return control;
    }
    if (state !== 'prompt' || !navigator.mediaDevices?.getUserMedia) return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '카메라 권한 요청';
    button.addEventListener('click', () => { if (live()) openStream(choice.value); });
    return button;
  }

  function renderAccess() {
    if (!dialog.open) return;
    updatePicker();
    const state = stream?.active ? 'granted' : access?.state || 'unknown';
    const badge = byId('permission-state');
    badge.textContent = cameraPermissionLabel(state);
    badge.dataset.state = state;
    // A site grant alone does not tell us if the OS or the host app allows capture.
    const deniedCapture = action === 'retry' && accessFailed && state !== 'blocked';
    const checkDevice = deniedCapture && state === 'granted';
    const canRequest = action === 'retry' && (state === 'denied' || state === 'prompt' || checkDevice);
    if (state === 'denied' && request.firstElementChild?.localName === 'button') request.replaceChildren();
    if (canRequest && !request.firstElementChild) {
      const control = requestControl(state);
      if (control) request.append(control);
    }
    request.hidden = !canRequest || !request.firstElementChild;
    byId('windows-camera-settings').hidden = !(checkDevice && platform === 'windows');
    const advice = byId('camera-advice');
    advice.hidden = deniedCapture && appleMobile;
    byId('apple-camera-help').hidden = !advice.hidden;
    if (advice.hidden) return;
    showGuide(false);
    if (checkDevice) {
      advice.textContent = {
        windows:'Windows 설정에서 ‘카메라 액세스’와 ‘데스크톱 앱이 카메라에 액세스하도록 허용’을 확인하세요.',
        chromeos:'오른쪽 아래 시간 → 설정 → 개인 정보 보호 및 보안 → 개인 정보 보호 설정에서 카메라 액세스를 켜세요. 설정이 잠겨 있으면 선생님께 알려 주세요.'
      }[platform] || '기기의 카메라 설정에서 이 브라우저가 카메라를 사용할 수 있는지 확인하세요.';
      return;
    }
    advice.textContent = {
      granted:'다른 앱이 카메라를 쓰고 있다면 닫아 보세요. 권한은 주소창 옆 사이트 설정에서 바꿀 수 있어요.',
      denied:'주소창 옆 사이트 설정에서 카메라를 허용할 수 있어요. 설정이 잠겨 있으면 선생님께 알려 주세요.',
      blocked:'학교 기기에서 설정이 잠겨 있으면 선생님께 알려 주세요.',
      prompt:'브라우저에서 카메라 사용을 물으면 허용을 선택하세요.'
    }[state] || '이 브라우저에서는 권한을 읽을 수 없어요. 주소창 옆 사이트 설정을 확인하세요.';
  }

  function accessChanged() {
    if (!dialog.open) return;
    if (access?.state === 'denied' || access?.state === 'blocked') {
      if (stream && action !== 'processing') {
        version++;
        accessFailed = true;
        problem('카메라 권한이 차단되어 웹캠을 껐어요.', true);
      }
      listChoices([], '');
    } else if (access?.state === 'granted' && action === 'retry' && !byId('camera-browser').hidden) {
      accessFailed = false;
      hint.textContent = '카메라 권한이 허용됐어요. 다시 시도를 눌러 주세요.';
    }
    renderAccess();
    refreshDevices();
  }

  async function refreshDevices() {
    if (!dialog.open || action === 'opening' || action === 'processing') return;
    const id = version;
    const devices = await cameraList(navigator.mediaDevices);
    if (id !== version || !dialog.open) return;
    if (!stream && ['denied','blocked'].includes(access?.state)) return listChoices([], '');
    const track = stream?.getVideoTracks()[0];
    const active = track?.getSettings().deviceId || devices.find(d => d.label === track?.label)?.deviceId;
    listChoices(devices, active || choice.value);
  }

  async function refreshSettings() {
    if (!dialog.open) return;
    const turn = ++accessVersion;
    const next = await cameraAccess();
    if (turn !== accessVersion || !dialog.open) return;
    access?.removeEventListener?.('change', accessChanged);
    access = next;
    access.addEventListener?.('change', accessChanged);
    if (action === 'retry' && byId('permission-state').dataset.state !== next.state) {
      accessChanged();
    } else {
      renderAccess();
      refreshDevices();
    }
  }

  help.addEventListener('toggle', () => {
    if (help.open) refreshSettings();
    else showGuide(false);
  });
  byId('check-camera').addEventListener('click', async () => {
    const state = byId('permission-state');
    await refreshSettings();
    if (dialog.open && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state.animate([{transform:'scale(1.08)'},{transform:'scale(1)'}], {duration:240});
    }
  });
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (help.open) refreshDevices(); });
  window.addEventListener('focus', () => { if (help.open) refreshSettings(); });

  async function playPreview(id, manual = false) {
    const current = stream;
    if (!current || id !== version) return;
    take.disabled = true;
    video.muted = video.playsInline = true;
    byId('viewfinder').classList.add('streaming');
    try {
      await video.play();
    } catch (error) {
      if (id !== version || current !== stream) return;
      if (!manual && error.name === 'NotAllowedError') {
        // Media capture succeeded. A playback restriction needs a user gesture, not a second stream.
        byId('viewfinder').classList.remove('streaming');
        hint.textContent = '웹캠이 켜졌어요. 아래 버튼을 눌러 미리보기를 시작하세요.';
        action = 'play';
        take.textContent = '미리보기 시작';
        take.disabled = false;
        return;
      }
      return problem('웹캠 영상을 재생하지 못했어요. 다시 시도해 주세요.', true);
    }
    if (id !== version || current !== stream) return;
    action = 'capture';
    renderAccess();
    take.textContent = task === 'register' ? '이 얼굴 등록' : '모의 결제하기';
    take.disabled = false;
    hint.textContent = '화면에 내 얼굴만 나오도록 정면을 바라보세요.';
  }

  async function openStream(deviceId = '', supplied = null) {
    const id = ++version;
    stop();
    dialog.classList.remove('has-problem');
    action = 'opening';
    accessFailed = false;
    request.replaceChildren();
    request.hidden = byId('camera-browser').hidden = byId('camera-url').hidden = true;
    renderAccess();
    byId('copy-address').textContent = '주소 복사';
    choice.disabled = true;
    take.textContent = task === 'register' ? '이 얼굴 등록' : '모의 결제하기';
    hint.textContent = '웹캠을 여는 중이에요. 카메라 사용을 허용해 주세요.';
    const media = navigator.mediaDevices;
    if (!window.isSecureContext) return problem('웹캠을 사용하려면 HTTPS 주소로 열어 주세요.');
    if (!media?.getUserMedia) return problem('이 브라우저에서는 웹캠을 열 수 없어요.', true);

    const capture = selected => media.getUserMedia({
      audio:false,
      video:{
        ...(selected ? {deviceId:{exact:selected}} : {facingMode:'user'}),
        width:{ideal:640}, height:{ideal:480}
      }
    });

    const known = supplied ? [] : await cameraList(media);
    if (id !== version) return shutdown(supplied);
    let selected = preferredCamera(known, known[0]?.label, deviceId);
    listChoices(known, selected);
    try {
      let current;
      try {
        current = supplied || await capture(selected);
      } catch (error) {
        if (id !== version) return;
        if (!selected || !['NotFoundError','OverconstrainedError'].includes(error.name)) throw error;
        selected = '';
        current = await capture('');
      }
      if (id !== version) return shutdown(current);
      stream = current;
      // On first use the browser exposes camera labels only after granting access.
      const devices = await cameraList(media);
      if (id !== version) return;
      const alternate = !selected && preferredCamera(devices, current.getVideoTracks()[0]?.label);
      if (alternate) {
        // The virtual driver can hold the physical camera until its own track is stopped.
        stop();
        listChoices(devices, alternate);
        current = await capture(alternate);
        if (id !== version) return shutdown(current);
        stream = current;
      }
      const [track] = current.getVideoTracks();
      if (!track || track.readyState === 'ended') return problem('웹캠 연결이 끊어졌어요. 다시 연결해 주세요.');
      const active = track.getSettings().deviceId || devices.find(d => d.label === track.label)?.deviceId;
      action = 'preview';
      listChoices(devices, active || alternate || selected);
      track.addEventListener('ended', () => {
        if (stream === current && id === version) problem('웹캠 연결이 끊어졌어요. 다시 연결해 주세요.');
      });
      video.srcObject = current;
    } catch (error) {
      if (id !== version) return;
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
        stop();
        await refreshSettings();
        if (id === version) {
          const state = access?.state;
          accessFailed = true;
          problem(state === 'denied' ? '카메라 권한이 차단됐어요. 아래 안내를 확인하세요.' : accessHint(state), true);
        }
      } else {
        problem(cameraProblem(error));
      }
      return;
    }
    await playPreview(id);
  }

  byId('copy-address').addEventListener('click', async () => {
    const id = version;
    const link = location.origin + location.pathname;
    try {
      await navigator.clipboard.writeText(link);
      if (id === version) byId('copy-address').textContent = '주소를 복사했어요';
    } catch {
      if (id !== version) return;
      const input = byId('camera-url');
      input.hidden = false;
      input.value = link;
      input.select();
    }
  });

  function open(mode) {
    task = mode;
    byId('capture-title').textContent = mode === 'register' ? '내 얼굴 등록' : '웹캠으로 결제하기';
    dialog.showModal();
    dialog.scrollTop = 0;
    openStream(choice.value);
    refreshSettings();
  }

  async function processFrame(frame, id, fromFile) {
    const registering = fromFile || task === 'register';
    const report = text => {
      if (fromFile) status.textContent = text;
      else problem(text);
    };
    let result;
    try {
      result = await readFace(frame);
      if (id !== version) return;
      if (result.error) return report(result.error);
      if (registering) {
        drawCrop(frame,result.box,reference);
        registered = result.descriptor.slice();
        byId('reference-icon').setAttribute('hidden','');
        byId('register-actions').hidden = true;
        reference.hidden = byId('clear-face').hidden = false;
        byId('register-title').textContent = '내 얼굴 등록 완료';
        status.textContent = '이제 웹캠으로 결제해 보세요.';
        if (!fromFile) close();
        onRegister();
      } else {
        const score = similarity(registered,result.descriptor);
        const snapshot = byId('scan-face');
        drawCrop(frame,result.box,snapshot);
        close();
        onPayment(score);
      }
    } catch {
      if (id === version) report(unavailable);
    } finally {
      result?.descriptor?.fill(0);
      forget(frame);
      if (fromFile && id === version) working(false);
    }
  }

  file.addEventListener('change', async () => {
    const photo = file.files[0];
    file.value = '';
    if (!photo) return;
    if (!['image/jpeg','image/png','image/webp'].includes(photo.type) || photo.size > 15*1024*1024) {
      status.textContent = '15MB 이하의 JPG, PNG 또는 WebP 사진을 선택하세요.';
      return;
    }
    const id = ++version;
    working(true);
    status.textContent = '사진에서 얼굴을 찾고 있어요.';
    let image;
    try {
      image = await createImageBitmap(photo);
      if (id !== version) return;
      const frame = frameOf(image);
      image.close();
      image = null;
      await processFrame(frame, id, true);
    } catch {
      if (id === version) {
        status.textContent = '사진을 열 수 없어요. 다른 사진을 선택하세요.';
        working(false);
      }
    } finally {
      image?.close();
    }
  });

  take.addEventListener('click', () => {
    if (action === 'retry') return openStream(choice.value);
    if (action === 'play') return playPreview(version, true);
    if (!stream || video.readyState < 2) return problem('영상이 준비되지 않았어요. 다시 시도하세요.');
    if (task === 'pay') onGesture();
    let frame;
    try {
      frame = frameOf(video);
    } catch {
      return problem('촬영하지 못했어요. 다시 시도하세요.');
    }
    const id = ++version;
    action = 'processing';
    stop();
    request.replaceChildren();
    request.hidden = choice.disabled = true;
    hint.textContent = '얼굴을 확인하고 있어요.';
    processFrame(frame, id, false);
  });

  byId('file-button').addEventListener('click',()=>file.click());
  byId('register-camera').addEventListener('click',()=>open('register'));
  byId('clear-face').addEventListener('click',onReset);
  byId('close-camera').addEventListener('click',close);
  choice.addEventListener('change',()=>{ if (choice.value) openStream(choice.value); });
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && dialog.open && action !== 'retry') close();
    else if (!document.hidden && help.open) refreshSettings();
  });
  prepareNetworks().catch(()=>{status.textContent = unavailable;});
  return { clear, pay:()=>open('pay'), get enrolled() {return Boolean(registered);} };
}
