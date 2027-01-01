// SPDX-License-Identifier: AGPL-3.0-only
// Only resize and close events cross the sandbox boundary. No form data goes to the parent.
(() => {
  const endpoint = 'https://script.google.com/macros/s/AKfycbxDUZAX1P6Z9zc9bPL59gipe59gnKtawaAAE3H4lGWDFVWfWVvCEvxJQ9R4SzkhpS0u/exec';
  const byId = id => document.getElementById(id);
  const form = document.querySelector('form');
  const submit = form.querySelector('button[type=submit]');
  const error = byId('error');
  const fields = form.elements;
  const emailPattern = /^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
  const failures = {
    invalid:'입력한 제목, 메일 주소와 내용을 다시 확인해 주세요.',
    busy:'접수가 몰리고 있습니다. 잠시 후 다시 보내 주세요.',
    limit:'현재 접수 한도에 도달했습니다. 잠시 후 다시 시도하거나 winf5531@gmail.com으로 문의해 주세요.',
    retry:'전송을 확인하지 못했습니다. 잠시 후 다시 보내 주세요.'
  };
  let sending = false;
  let messageId;
  document.documentElement.classList.toggle('violet',location.hash === '#violet');
  const main = document.querySelector('main');
  const sendSize = () => parent.postMessage({type:'feedback:height',height:main.offsetHeight},'*');
  new ResizeObserver(sendSize).observe(main);
  function close() {
    if (!sending) parent.postMessage({type:'feedback:close'},'*');
  }
  byId('cancel').addEventListener('click',close);
  byId('ok').addEventListener('click',close);
  document.addEventListener('keydown',event=>{
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });

  function problem(text, field) {
    error.textContent = text;
    error.hidden = false;
    if (field) {
      field.setAttribute('aria-invalid','true');
      field.focus();
    } else {
      error.scrollIntoView({block:'nearest'});
    }
  }

  form.addEventListener('input',()=>{
    messageId = undefined;
    error.hidden = true;
    form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
    byId('count').textContent = fields.body.value.length.toLocaleString('ko-KR') + ' / 3,000';
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    const title = fields.title.value.trim();
    const reply = fields.reply.value.trim();
    const body = fields.body.value.trim();
    if (!title || title.length > 100 || /[\u0000-\u001f\u007f\u2028\u2029]/.test(title)) {
      return problem('제목을 100자 이내로 입력해 주세요.',fields.title);
    }
    if (reply.length > 254 || !emailPattern.test(reply)) {
      return problem('답변 받을 메일 주소를 정확히 입력해 주세요.',fields.reply);
    }
    if (!body || body.length > 3000 || /[\u0000-\u0008\u000b-\u001f\u007f]/.test(body)) {
      return problem('내용을 3,000자 이내로 입력해 주세요.',fields.body);
    }
    if (!fields.consent.checked) return problem('이메일 주소 수집과 이용에 동의해 주세요.',fields.consent);
    if (fields.website.value) return problem(failures.invalid);

    // A retry with unchanged input reuses the same ID so the receiver can return the prior receipt.
    messageId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');
    const data = new URLSearchParams({site:'ai-classroom',title,reply,body,consent:'yes',website:'',id:messageId});
    error.hidden = true;
    sending = true;
    submit.textContent = '보내는 중…';
    for (const field of fields) field.disabled = true;
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),25000);
    try {
      const response = await fetch(endpoint,{
        method:'POST', body:data, credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal
      });
      if (!response.ok) throw Error();
      const receipt = await response.json();
      if (receipt?.ok !== true || receipt.id !== messageId) {
        return problem(Object.hasOwn(failures,receipt?.code) ? failures[receipt.code] : failures.retry);
      }
      form.reset();
      form.hidden = true;
      byId('done').hidden = false;
      byId('ok').focus();
    } catch {
      problem(failures.retry);
    } finally {
      clearTimeout(timeout);
      sending = false;
      for (const field of fields) field.disabled = false;
      submit.textContent = '보내기';
    }
  });
})();
