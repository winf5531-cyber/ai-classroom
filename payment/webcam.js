// SPDX-License-Identifier: AGPL-3.0-only

// Only devices with IDs can be selected. Some browsers omit their names.
export async function cameraList(media) {
  try {
    const devices = await media.enumerateDevices();
    return devices.filter(d => d.kind === 'videoinput' && d.deviceId)
      .map(({deviceId,label}, index) => ({deviceId, label:label?.trim() || '카메라 ' + (index + 1)}));
  } catch {
    return [];
  }
}

// Match the pose activity on LG laptops. Always respect a manual device choice.
export function preferredCamera(devices, label = devices[0]?.label, selected = '') {
  if (selected) return selected;
  if (!/Mirametrix Virtual Camera/i.test(label)) return '';
  return devices.find(d => /^LGE FHD Camera\b/i.test(d.label))?.deviceId || '';
}

export async function cameraAccess() {
  const policy = document.permissionsPolicy ?? document.featurePolicy;
  if (policy?.allowsFeature?.('camera') === false) return {state:'blocked'};
  try {
    return await navigator.permissions.query({name:'camera'});
  } catch {
    return {state:'unknown'};
  }
}

export function accessHint(state) {
  if (state === 'blocked') return '이 창에서는 카메라를 사용할 수 없어요.';
  if (state === 'granted') return '사이트 권한은 허용됐지만 카메라가 열리지 않았어요.';
  if (state === 'prompt') return '카메라 권한을 확인하지 못했어요. 다시 시도를 누르고 카메라 사용을 허용해 주세요.';
  if (state === 'denied') return '주소창 옆 사이트 설정에서 카메라 권한을 허용한 뒤 다시 시도해 주세요.';
  return '카메라 권한을 확인한 뒤 다시 시도해 주세요.';
}

// Choose help text only. iPad browsers in desktop mode can report a Mac user agent.
export function cameraPlatform({userAgentData, platform = '', userAgent = '', maxTouchPoints = 0}) {
  const device = [userAgentData?.platform, platform, userAgent].join(' ');
  if (/\biPad|\biPhone|\biPod/i.test(device) || (/\bMac(Intel|intosh)/i.test(device) && maxTouchPoints > 1)) {
    return /\bCriOS\//i.test(userAgent) ? 'ios-chrome' : 'ios';
  }
  if (/\b(CrOS|Chrome ?OS)\b/i.test(device)) return 'chromeos';
  if (/\b(Windows|Win32|Win64)\b/i.test(device)) return 'windows';
  return 'other';
}

export function cameraPermissionLabel(state) {
  return {
    granted:'허용됨', denied:'차단됨', prompt:'허용 필요', blocked:'이 창에서 차단됨'
  }[state] || '확인 불가';
}

// This is a browser-owned, camera-only control. Only a user gesture can start a track.
export function cameraRequest({ deviceId, onTrack, onError, onCancel }) {
  if (!window.HTMLCameraElement) return null;
  const control = document.createElement('camera');
  if (typeof control.setConstraints !== 'function' || !('ontrack' in control)) return null;
  try {
    const camera = deviceId ? {deviceId:{exact:deviceId}} : {facingMode:'user'};
    control.setConstraints({...camera, width:{ideal:640}, height:{ideal:480}});
  } catch {
    return null;
  }
  control.addEventListener('track', () => {
    if (control.track?.kind === 'video') onTrack(control.track);
  });
  control.addEventListener('error', () => onError(control.error));
  control.addEventListener('cancel', onCancel);
  return control;
}
